import 'dotenv/config';
import express from 'express';
import pg from 'pg';
const app=express();
const pool=new pg.Pool({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||5432),database:process.env.DB_NAME||'diabetes_tracker',user:process.env.DB_USER||'postgres',password:process.env.DB_PASSWORD,connectionTimeoutMillis:5000});
pool.on('error', e=>console.error('Database pool:',e.message));
app.use(express.json({limit:'100kb'}));
const glucose=['breakfast_before','breakfast_after','lunch_before','lunch_after','dinner_before','dinner_after','bedtime','overnight'];
const units=['g','kg','ml','litre','cup','tbsp','tsp','slice','piece','portion'];
const meals=['breakfast','lunch','dinner'];
function dateOK(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function validate(body){
 if(!body||!dateOK(body.entry_date))throw Error('Valid entry date required (YYYY-MM-DD).');
 const out={entry_date:body.entry_date,notes:body.notes??''};
 if(typeof out.notes!=='string'||out.notes.length>2000)throw Error('Notes must contain at most 2,000 characters.');
 for(const k of glucose){const v=body[k];if(v==null||v===''){out[k]=null;continue;}if(typeof v!=='number'||!Number.isFinite(v)||v<0.1||v>60||Math.abs(v*10-Math.round(v*10))>1e-8)throw Error(`Invalid glucose value: ${k} (0.1 to 60.0 mmol/L).`);out[k]=v;}
 if(!Array.isArray(body.foods)||body.foods.length>90)throw Error('Foods must be a list of at most 90 items.');
 out.foods=body.foods.map((f,i)=>{if(!f||!meals.includes(f.meal_type)||typeof f.food_name!=='string'||!f.food_name.trim()||f.food_name.length>150||!units.includes(f.unit)||![f.amount,f.carbs_g].every(v=>typeof v==='number'&&Number.isFinite(v))||f.amount<=0||f.amount>100000||f.carbs_g<0||f.carbs_g>10000||[f.amount,f.carbs_g].some(v=>Math.abs(v*100-Math.round(v*100))>1e-7))throw Error(`Invalid food item ${i+1}: check meal, name, amount, unit and carbohydrates.`);return {...f,food_name:f.food_name.trim()};});
 return out;
}
app.get('/api/health',async(_req,res)=>{try{await pool.query('SELECT 1');res.json({status:'ok',database:'connected'});}catch{res.status(503).json({error:'Database unavailable'});}});
app.get('/api/logs',async(_req,res)=>{
 try{const {rows}=await pool.query(`SELECT d.id,to_char(d.entry_date,'YYYY-MM-DD') AS entry_date,${glucose.map(k=>'d.'+k).join(',')},COALESCE(SUM(f.carbs_g),0)::float AS total_carbs FROM daily_log d LEFT JOIN meal_food f ON f.daily_log_id=d.id GROUP BY d.id ORDER BY d.entry_date DESC LIMIT 365`);res.json(rows);}catch(e){console.error(e);res.status(503).json({error:'Unable to load logs; verify database schema.'});}
});
app.get('/api/logs/:date',async(req,res)=>{
 if(!dateOK(req.params.date))return res.status(400).json({error:'Invalid date.'});
 try{
 const {rows}=await pool.query(`SELECT id,to_char(entry_date,'YYYY-MM-DD') AS entry_date,${glucose.join(',')},notes FROM daily_log WHERE entry_date=$1`,[req.params.date]);
 if(!rows.length)return res.json(null);
 const food=await pool.query('SELECT id,meal_type,food_name,amount::float,unit,carbs_g::float FROM meal_food WHERE daily_log_id=$1 ORDER BY id',[rows[0].id]);
 res.json({...rows[0],foods:food.rows});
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
 await client.query('COMMIT');res.json({saved:true,id,food_count:data.foods.length});
 }catch(e){await client.query('ROLLBACK').catch(()=>{});console.error(e);res.status(503).json({error:'Could not save. Check schema and database.'});}
 finally{client.release();}
});
app.use((err,_req,res,_next)=>res.status(400).json({error:'Malformed request.'}));
const port=Number(process.env.PORT||5000);
app.listen(port,'127.0.0.1',()=>console.log(`API http://127.0.0.1:${port}`));
