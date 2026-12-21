import 'dotenv/config';
import express from 'express';
import pg from 'pg';
import { validateAnalyticsRange } from './analyticsValidation.js';
const app=express();
const pool=new pg.Pool({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||5432),database:process.env.DB_NAME||'diabetes_tracker',user:process.env.DB_USER||'postgres',password:process.env.DB_PASSWORD,connectionTimeoutMillis:5000});
pool.on('error', e=>console.error('Database pool:',e.message));
app.use(express.json({limit:'100kb'}));
const glucose=['breakfast_before','breakfast_after','lunch_before','lunch_after','dinner_before','dinner_after','bedtime','overnight'];
const units=['g','kg','ml','litre','cup','tbsp','tsp','slice','piece','portion'];
const meals=['breakfast','lunch','dinner'];
const insulinCategories=['basal','bolus','correction','other'];
function dateOK(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function timeOK(s){return typeof s==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);}
function validate(body){
 if(!body||!dateOK(body.entry_date))throw Error('Valid entry date required (YYYY-MM-DD).');
 const out={entry_date:body.entry_date,notes:body.notes??''};
 if(typeof out.notes!=='string'||out.notes.length>2000)throw Error('Notes must contain at most 2,000 characters.');
 for(const k of glucose){const v=body[k];if(v==null||v===''){out[k]=null;continue;}if(typeof v!=='number'||!Number.isFinite(v)||v<0.1||v>60||Math.abs(v*10-Math.round(v*10))>1e-8)throw Error(`Invalid glucose value: ${k} (0.1 to 60.0 mmol/L).`);out[k]=v;}
 if(!Array.isArray(body.foods)||body.foods.length>90)throw Error('Foods must be a list of at most 90 items.');
 out.foods=body.foods.map((f,i)=>{if(!f||!meals.includes(f.meal_type)||typeof f.food_name!=='string'||!f.food_name.trim()||f.food_name.length>150||!units.includes(f.unit)||![f.amount,f.carbs_g].every(v=>typeof v==='number'&&Number.isFinite(v))||f.amount<=0||f.amount>100000||f.carbs_g<0||f.carbs_g>10000||[f.amount,f.carbs_g].some(v=>Math.abs(v*100-Math.round(v*100))>1e-7))throw Error(`Invalid food item ${i+1}: check meal, name, amount, unit and carbohydrates.`);return {...f,food_name:f.food_name.trim()};});
 if(body.insulin!=null&&!Array.isArray(body.insulin)||body.insulin!=null&&body.insulin.length>90)throw Error('Insulin records must be a list of at most 90 items.');
 const insulin=body.insulin??[];
 out.insulin=insulin.map((i,index)=>{if(!i||typeof i.insulin_name!=='string'||!i.insulin_name.trim()||i.insulin_name.length>100||!insulinCategories.includes(i.insulin_category)||typeof i.dose_units!=='number'||!Number.isFinite(i.dose_units)||i.dose_units<=0||i.dose_units>1000||Math.abs(i.dose_units*100-Math.round(i.dose_units*100))>1e-7||!dateOK(i.admin_date)||!timeOK(i.admin_time)||(i.associated_meal!==null&&i.associated_meal!==''&&!meals.includes(i.associated_meal)))throw Error(`Invalid insulin record ${index+1}: check name, category, dose, date, time and associated meal.`);return {insulin_name:i.insulin_name.trim(),insulin_category:i.insulin_category,dose_units:i.dose_units,admin_date:i.admin_date,admin_time:i.admin_time,associated_meal:i.associated_meal||null};});
 return out;
}
app.get('/api/health',async(_req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ok',database:'connected'});}catch{res.status(503).json({error:'Database unavailable'});}});
app.get('/api/logs',async(_req,res)=>{
 try{const {rows}=await pool.query(`SELECT d.id,to_char(d.entry_date,'YYYY-MM-DD') AS entry_date,${glucose.map(k=>'d.'+k).join(',')},COALESCE((SELECT SUM(f.carbs_g) FROM meal_food f WHERE f.daily_log_id=d.id),0)::float AS total_carbs,COALESCE((SELECT SUM(i.dose_units) FROM insulin_record i WHERE i.daily_log_id=d.id),0)::float AS total_insulin_units FROM daily_log d ORDER BY d.entry_date DESC LIMIT 365`);res.json(rows);}catch(e){console.error(e);res.status(503).json({error:'Unable to load logs; verify database schema.'});}
});
app.get('/api/analytics',async(req,res)=>{
 const range=validateAnalyticsRange(req.query);
 if(!range.valid)return res.status(400).json({error:range.error});
 const {startDate,endDate}=range;
 try{
  const [daily,meal,insulin]=await Promise.all([
   pool.query(`SELECT to_char(entry_date,'YYYY-MM-DD') AS entry_date,${glucose.join(',')} FROM daily_log WHERE entry_date BETWEEN $1 AND $2 ORDER BY entry_date`,[startDate,endDate]),
   pool.query(`SELECT to_char(d.entry_date,'YYYY-MM-DD') AS entry_date,f.meal_type,SUM(f.carbs_g)::float AS carbs_g,COUNT(f.id)::int AS food_count FROM daily_log d JOIN meal_food f ON f.daily_log_id=d.id WHERE d.entry_date BETWEEN $1 AND $2 GROUP BY d.entry_date,f.meal_type ORDER BY d.entry_date,f.meal_type`,[startDate,endDate]),
   pool.query(`SELECT to_char(i.admin_date,'YYYY-MM-DD') AS admin_date,to_char(i.admin_time,'HH24:MI:SS') AS admin_time,i.insulin_name,i.insulin_category,i.dose_units::float AS dose_units,i.associated_meal FROM insulin_record i WHERE i.admin_date BETWEEN $1 AND $2 ORDER BY i.admin_date,i.admin_time,i.id`,[startDate,endDate])
  ]);
  res.json({dailyLogs:daily.rows,meals:meal.rows,insulin:insulin.rows});
 }catch(e){console.error(e);res.status(503).json({error:'Unable to load analytics; verify database connection and schema.'});}
});
app.get('/api/logs/:date',async(req,res)=>{
 if(!dateOK(req.params.date))return res.status(400).json({error:'Invalid date.'});
 try{
 const {rows}=await pool.query(`SELECT id,to_char(entry_date,'YYYY-MM-DD') AS entry_date,${glucose.join(',')},notes FROM daily_log WHERE entry_date=$1`,[req.params.date]);
 if(!rows.length)return res.json(null);
 const food=await pool.query('SELECT id,meal_type,food_name,amount::float,unit,carbs_g::float FROM meal_food WHERE daily_log_id=$1 ORDER BY id',[rows[0].id]);
 const insulin=await pool.query(`SELECT id,insulin_name,insulin_category,dose_units::float,to_char(admin_date,'YYYY-MM-DD') AS admin_date,to_char(admin_time,'HH24:MI') AS admin_time,associated_meal FROM insulin_record WHERE daily_log_id=$1 ORDER BY admin_date,admin_time,id`,[rows[0].id]);
 res.json({...rows[0],foods:food.rows,insulin:insulin.rows});
 }catch(e){console.error(e);res.status(503).json({error:'Unable to load day.'});}
});
app.post('/api/logs',async(req,res)=>{
 let data;try{data=validate(req.body);}catch(e){return res.status(400).json({error:e.message});}
 const client=await pool.connect().catch(()=>null);
 if(!client)return res.status(503).json({error:'Database unavailable.'});
 try{
 await client.query('BEGIN');
 const cols=['entry_date',...glucose,'notes'];const vals=[data.entry_date,...glucose.map(k=>data[k]),data.notes];
 const query=`INSERT INTO daily_log (${cols.join(',')}) VALUES (${cols.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT(entry_date) DO UPDATE SET ${cols.slice(1).map(k=>k+'=EXCLUDED.'+k).join(',')} RETURNING id`;
 const {rows}=await client.query(query,vals);const id=rows[0].id;
 await client.query('DELETE FROM meal_food WHERE daily_log_id=$1',[id]);
 for(const f of data.foods)await client.query('INSERT INTO meal_food (daily_log_id,meal_type,food_name,amount,unit,carbs_g) VALUES ($1,$2,$3,$4,$5,$6)',[id,f.meal_type,f.food_name,f.amount,f.unit,f.carbs_g]);
 await client.query('DELETE FROM insulin_record WHERE daily_log_id=$1',[id]);
 for(const i of data.insulin)await client.query('INSERT INTO insulin_record (daily_log_id,insulin_name,insulin_category,dose_units,admin_date,admin_time,associated_meal) VALUES ($1,$2,$3,$4,$5,$6,$7)',[id,i.insulin_name,i.insulin_category,i.dose_units,i.admin_date,i.admin_time,i.associated_meal]);
 await client.query('COMMIT');res.json({saved:true,id,food_count:data.foods.length,insulin_count:data.insulin.length});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});console.error(e);res.status(503).json({error:'Could not save. Check schema and database.'});}
 finally{client.release();}
});
app.use((err,_req,res,_next)=>res.status(400).json({error:'Malformed request.'}));
const port=Number(process.env.PORT||5000);
app.listen(port,'127.0.0.1',()=>console.log(`API http://127.0.0.1:${port}`));
