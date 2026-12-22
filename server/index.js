import 'dotenv/config';
import express from 'express';
import pg from 'pg';
import { validateAnalyticsRange } from './analyticsValidation.js';
import {
 validateMedication,
 validateMedicationFilters,
 validateMedicationId,
} from './medicationValidation.js';
import {
 buildActivitySummary,
 validateActivity,
 validateActivityFilters,
 validateActivityId,
} from './activityValidation.js';
import {
 validateBloodPressureMeasurement,
 validateMeasurementFilters,
 validateMeasurementId,
 validateWeightMeasurement,
} from './measurementValidation.js';
import {
 validateLifestyleEntry,
 validateLifestyleFilters,
 validateLifestyleId,
} from './lifestyleValidation.js';
const app=express();
const pool=new pg.Pool({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||5432),database:process.env.DB_NAME||'diabetes_tracker',user:process.env.DB_USER||'postgres',password:process.env.DB_PASSWORD,connectionTimeoutMillis:5000});
pool.on('error', e=>console.error('Database pool:',e.message));
app.use(express.json({limit:'100kb'}));
const glucose=['breakfast_before','breakfast_after','lunch_before','lunch_after','dinner_before','dinner_after','bedtime','overnight'];
const units=['g','kg','ml','litre','cup','tbsp','tsp','slice','piece','portion'];
const meals=['breakfast','lunch','dinner'];
const insulinCategories=['basal','bolus','correction','other'];
const medicationColumns='id,medication_name,medication_category,dosage_amount::text AS dosage_amount,dosage_unit,administration_datetime,administration_route,notes,created_at,updated_at';
const activityColumns="id,to_char(entry_date,'YYYY-MM-DD') AS entry_date,activity_type,to_char(start_time,'HH24:MI') AS start_time,duration_minutes,intensity,notes,created_at";
const weightColumns="id,to_char(measurement_date,'YYYY-MM-DD') AS measurement_date,to_char(measurement_time,'HH24:MI') AS measurement_time,weight_kg::text AS weight_kg,notes,created_at";
const bloodPressureColumns="id,to_char(measurement_date,'YYYY-MM-DD') AS measurement_date,to_char(measurement_time,'HH24:MI') AS measurement_time,systolic,diastolic,pulse,notes,created_at";
const lifestyleColumns="id,to_char(entry_date,'YYYY-MM-DD') AS entry_date,sleep_hours::text AS sleep_hours,stress_level,illness_notes,general_notes,created_at,updated_at";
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
app.get('/api/medications',async(req,res)=>{
 const filters=validateMedicationFilters(req.query);
 if(!filters.valid)return res.status(400).json({error:filters.error});
 const conditions=[];const values=[];
 if(filters.startAt){values.push(filters.startAt);conditions.push(`administration_datetime >= $${values.length}::timestamptz`);}
 if(filters.endBefore){values.push(filters.endBefore);conditions.push(`administration_datetime < $${values.length}::timestamptz`);}
 if(filters.medicationName){values.push(`%${filters.medicationName}%`);conditions.push(`medication_name ILIKE $${values.length}`);}
 const where=conditions.length?`WHERE ${conditions.join(' AND ')}`:'';
 try{
  const {rows}=await pool.query(`SELECT ${medicationColumns} FROM medication_record ${where} ORDER BY administration_datetime DESC,id DESC`,values);
  res.json({records:rows,count:rows.length});
 }catch(e){console.error('Medication list query failed:',e.message);res.status(503).json({error:'Unable to load medication history. Check database connection and apply the Phase 5.1 migration.'});}
});
app.get('/api/medications/:id',async(req,res)=>{
 if(!validateMedicationId(req.params.id))return res.status(400).json({error:'Invalid medication record ID.'});
 try{
  const {rows}=await pool.query(`SELECT ${medicationColumns} FROM medication_record WHERE id=$1`,[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Medication record not found.'});
  res.json({record:rows[0]});
 }catch(e){console.error('Medication lookup failed:',e.message);res.status(503).json({error:'Unable to load medication record. Check database connection and migration.'});}
});
app.post('/api/medications',async(req,res)=>{
 const result=validateMedication(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const m=result.medication;
 try{
  const {rows}=await pool.query(`INSERT INTO medication_record (medication_name,medication_category,dosage_amount,dosage_unit,administration_datetime,administration_route,notes) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${medicationColumns}`,[m.medication_name,m.medication_category,m.dosage_amount,m.dosage_unit,m.administration_datetime,m.administration_route,m.notes]);
  res.status(201).json({record:rows[0]});
 }catch(e){console.error('Medication creation failed:',e.message);res.status(503).json({error:'Unable to save medication record. Check database connection and apply the Phase 5.1 migration.'});}
});
app.put('/api/medications/:id',async(req,res)=>{
 if(!validateMedicationId(req.params.id))return res.status(400).json({error:'Invalid medication record ID.'});
 const result=validateMedication(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const m=result.medication;
 try{
  const {rows}=await pool.query(`UPDATE medication_record SET medication_name=$1,medication_category=$2,dosage_amount=$3,dosage_unit=$4,administration_datetime=$5,administration_route=$6,notes=$7,updated_at=NOW() WHERE id=$8 RETURNING ${medicationColumns}`,[m.medication_name,m.medication_category,m.dosage_amount,m.dosage_unit,m.administration_datetime,m.administration_route,m.notes,req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Medication record not found.'});
  res.json({record:rows[0]});
 }catch(e){console.error('Medication update failed:',e.message);res.status(503).json({error:'Unable to update medication record. Check database connection and migration.'});}
});
app.delete('/api/medications/:id',async(req,res)=>{
 if(!validateMedicationId(req.params.id))return res.status(400).json({error:'Invalid medication record ID.'});
 try{
  const {rows}=await pool.query('DELETE FROM medication_record WHERE id=$1 RETURNING id',[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Medication record not found.'});
  res.json({deleted:true,id:rows[0].id});
 }catch(e){console.error('Medication deletion failed:',e.message);res.status(503).json({error:'Unable to delete medication record. Check database connection and migration.'});}
});
app.get('/api/activities',async(req,res)=>{
 const filters=validateActivityFilters(req.query);
 if(!filters.valid)return res.status(400).json({error:filters.error});
 const conditions=[];const values=[];
 if(filters.startDate){values.push(filters.startDate);conditions.push(`entry_date >= $${values.length}::date`);}
 if(filters.endDate){values.push(filters.endDate);conditions.push(`entry_date <= $${values.length}::date`);}
 const where=conditions.length?`WHERE ${conditions.join(' AND ')}`:'';
 try{
  const {rows}=await pool.query(`SELECT ${activityColumns} FROM physical_activity ${where} ORDER BY entry_date DESC,start_time DESC,id DESC`,values);
  res.json({records:rows,count:rows.length,summary:buildActivitySummary(rows)});
 }catch(e){console.error('Activity list query failed:',e.message);res.status(503).json({error:'Unable to load activity history. Check database connection and apply the Phase 5.1 migration.'});}
});
app.get('/api/activities/:id',async(req,res)=>{
 if(!validateActivityId(req.params.id))return res.status(400).json({error:'Invalid activity record ID.'});
 try{
  const {rows}=await pool.query(`SELECT ${activityColumns} FROM physical_activity WHERE id=$1`,[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Activity record not found.'});
  res.json({record:rows[0]});
 }catch(e){console.error('Activity lookup failed:',e.message);res.status(503).json({error:'Unable to load activity record. Check database connection and migration.'});}
});
app.post('/api/activities',async(req,res)=>{
 const result=validateActivity(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const a=result.activity;
 try{
  const {rows}=await pool.query(`INSERT INTO physical_activity (entry_date,activity_type,start_time,duration_minutes,intensity,notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${activityColumns}`,[a.entry_date,a.activity_type,a.start_time,a.duration_minutes,a.intensity,a.notes]);
  res.status(201).json({record:rows[0]});
 }catch(e){console.error('Activity creation failed:',e.message);res.status(503).json({error:'Unable to save activity record. Check database connection and apply the Phase 5.1 migration.'});}
});
app.put('/api/activities/:id',async(req,res)=>{
 if(!validateActivityId(req.params.id))return res.status(400).json({error:'Invalid activity record ID.'});
 const result=validateActivity(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const a=result.activity;
 try{
  const {rows}=await pool.query(`UPDATE physical_activity SET entry_date=$1,activity_type=$2,start_time=$3,duration_minutes=$4,intensity=$5,notes=$6 WHERE id=$7 RETURNING ${activityColumns}`,[a.entry_date,a.activity_type,a.start_time,a.duration_minutes,a.intensity,a.notes,req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Activity record not found.'});
  res.json({record:rows[0]});
 }catch(e){console.error('Activity update failed:',e.message);res.status(503).json({error:'Unable to update activity record. Check database connection and migration.'});}
});
app.delete('/api/activities/:id',async(req,res)=>{
 if(!validateActivityId(req.params.id))return res.status(400).json({error:'Invalid activity record ID.'});
 try{
  const {rows}=await pool.query('DELETE FROM physical_activity WHERE id=$1 RETURNING id',[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Activity record not found.'});
  res.json({deleted:true,id:rows[0].id});
 }catch(e){console.error('Activity deletion failed:',e.message);res.status(503).json({error:'Unable to delete activity record. Check database connection and migration.'});}
});
app.get('/api/weights',async(req,res)=>{
 const filters=validateMeasurementFilters(req.query);
 if(!filters.valid)return res.status(400).json({error:filters.error});
 const conditions=[];const values=[];
 if(filters.startDate){values.push(filters.startDate);conditions.push(`measurement_date >= $${values.length}::date`);}
 if(filters.endDate){values.push(filters.endDate);conditions.push(`measurement_date <= $${values.length}::date`);}
 const where=conditions.length?`WHERE ${conditions.join(' AND ')}`:'';
 try{
  const {rows}=await pool.query(`SELECT ${weightColumns} FROM weight_measurement ${where} ORDER BY measurement_date DESC,measurement_time DESC,id DESC`,values);
  res.json({measurements:rows,count:rows.length});
 }catch(e){console.error('Weight list query failed:',e.message);res.status(503).json({error:'Unable to load weight history. Check database connection and apply the Phase 5.1 migration.'});}
});
app.get('/api/weights/:id',async(req,res)=>{
 if(!validateMeasurementId(req.params.id))return res.status(400).json({error:'Invalid weight record ID.'});
 try{
  const {rows}=await pool.query(`SELECT ${weightColumns} FROM weight_measurement WHERE id=$1`,[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Weight record not found.'});
  res.json({measurement:rows[0]});
 }catch(e){console.error('Weight lookup failed:',e.message);res.status(503).json({error:'Unable to load weight record. Check database connection and migration.'});}
});
app.post('/api/weights',async(req,res)=>{
 const result=validateWeightMeasurement(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const m=result.measurement;
 try{
  const {rows}=await pool.query(`INSERT INTO weight_measurement (measurement_date,measurement_time,weight_kg,notes) VALUES ($1,$2,$3,$4) RETURNING ${weightColumns}`,[m.measurement_date,m.measurement_time,m.weight_kg,m.notes]);
  res.status(201).json({measurement:rows[0]});
 }catch(e){console.error('Weight creation failed:',e.message);res.status(503).json({error:'Unable to save weight measurement. Check database connection and apply the Phase 5.1 migration.'});}
});
app.put('/api/weights/:id',async(req,res)=>{
 if(!validateMeasurementId(req.params.id))return res.status(400).json({error:'Invalid weight record ID.'});
 const result=validateWeightMeasurement(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const m=result.measurement;
 try{
  const {rows}=await pool.query(`UPDATE weight_measurement SET measurement_date=$1,measurement_time=$2,weight_kg=$3,notes=$4 WHERE id=$5 RETURNING ${weightColumns}`,[m.measurement_date,m.measurement_time,m.weight_kg,m.notes,req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Weight record not found.'});
  res.json({measurement:rows[0]});
 }catch(e){console.error('Weight update failed:',e.message);res.status(503).json({error:'Unable to update weight measurement. Check database connection and migration.'});}
});
app.delete('/api/weights/:id',async(req,res)=>{
 if(!validateMeasurementId(req.params.id))return res.status(400).json({error:'Invalid weight record ID.'});
 try{
  const {rows}=await pool.query('DELETE FROM weight_measurement WHERE id=$1 RETURNING id',[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Weight record not found.'});
  res.json({deleted:true,id:rows[0].id});
 }catch(e){console.error('Weight deletion failed:',e.message);res.status(503).json({error:'Unable to delete weight record. Check database connection and migration.'});}
});
app.get('/api/blood-pressure',async(req,res)=>{
 const filters=validateMeasurementFilters(req.query);
 if(!filters.valid)return res.status(400).json({error:filters.error});
 const conditions=[];const values=[];
 if(filters.startDate){values.push(filters.startDate);conditions.push(`measurement_date >= $${values.length}::date`);}
 if(filters.endDate){values.push(filters.endDate);conditions.push(`measurement_date <= $${values.length}::date`);}
 const where=conditions.length?`WHERE ${conditions.join(' AND ')}`:'';
 try{
  const {rows}=await pool.query(`SELECT ${bloodPressureColumns} FROM blood_pressure_measurement ${where} ORDER BY measurement_date DESC,measurement_time DESC,id DESC`,values);
  res.json({measurements:rows,count:rows.length});
 }catch(e){console.error('Blood pressure list query failed:',e.message);res.status(503).json({error:'Unable to load blood pressure history. Check database connection and apply the Phase 5.1 migration.'});}
});
app.get('/api/blood-pressure/:id',async(req,res)=>{
 if(!validateMeasurementId(req.params.id))return res.status(400).json({error:'Invalid blood pressure record ID.'});
 try{
  const {rows}=await pool.query(`SELECT ${bloodPressureColumns} FROM blood_pressure_measurement WHERE id=$1`,[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Blood pressure record not found.'});
  res.json({measurement:rows[0]});
 }catch(e){console.error('Blood pressure lookup failed:',e.message);res.status(503).json({error:'Unable to load blood pressure record. Check database connection and migration.'});}
});
app.post('/api/blood-pressure',async(req,res)=>{
 const result=validateBloodPressureMeasurement(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const m=result.measurement;
 try{
  const {rows}=await pool.query(`INSERT INTO blood_pressure_measurement (measurement_date,measurement_time,systolic,diastolic,pulse,notes) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${bloodPressureColumns}`,[m.measurement_date,m.measurement_time,m.systolic,m.diastolic,m.pulse,m.notes]);
  res.status(201).json({measurement:rows[0]});
 }catch(e){console.error('Blood pressure creation failed:',e.message);res.status(503).json({error:'Unable to save blood pressure measurement. Check database connection and apply the Phase 5.1 migration.'});}
});
app.put('/api/blood-pressure/:id',async(req,res)=>{
 if(!validateMeasurementId(req.params.id))return res.status(400).json({error:'Invalid blood pressure record ID.'});
 const result=validateBloodPressureMeasurement(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const m=result.measurement;
 try{
  const {rows}=await pool.query(`UPDATE blood_pressure_measurement SET measurement_date=$1,measurement_time=$2,systolic=$3,diastolic=$4,pulse=$5,notes=$6 WHERE id=$7 RETURNING ${bloodPressureColumns}`,[m.measurement_date,m.measurement_time,m.systolic,m.diastolic,m.pulse,m.notes,req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Blood pressure record not found.'});
  res.json({measurement:rows[0]});
 }catch(e){console.error('Blood pressure update failed:',e.message);res.status(503).json({error:'Unable to update blood pressure measurement. Check database connection and migration.'});}
});
app.delete('/api/blood-pressure/:id',async(req,res)=>{
 if(!validateMeasurementId(req.params.id))return res.status(400).json({error:'Invalid blood pressure record ID.'});
 try{
  const {rows}=await pool.query('DELETE FROM blood_pressure_measurement WHERE id=$1 RETURNING id',[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Blood pressure record not found.'});
  res.json({deleted:true,id:rows[0].id});
 }catch(e){console.error('Blood pressure deletion failed:',e.message);res.status(503).json({error:'Unable to delete blood pressure record. Check database connection and migration.'});}
});
app.get('/api/lifestyle',async(req,res)=>{
 const filters=validateLifestyleFilters(req.query);
 if(!filters.valid)return res.status(400).json({error:filters.error});
 const conditions=[];const values=[];
 if(filters.startDate){values.push(filters.startDate);conditions.push(`entry_date >= $${values.length}::date`);}
 if(filters.endDate){values.push(filters.endDate);conditions.push(`entry_date <= $${values.length}::date`);}
 const where=conditions.length?`WHERE ${conditions.join(' AND ')}`:'';
 try{
  const {rows}=await pool.query(`SELECT ${lifestyleColumns} FROM lifestyle_entry ${where} ORDER BY entry_date DESC,id DESC`,values);
  res.json({entries:rows,count:rows.length});
 }catch(e){console.error('Lifestyle list query failed:',e.message);res.status(503).json({error:'Unable to load lifestyle history. Check database connection and apply the Phase 5.1 migration.'});}
});
app.get('/api/lifestyle/:id',async(req,res)=>{
 if(!validateLifestyleId(req.params.id))return res.status(400).json({error:'Invalid lifestyle entry ID.'});
 try{
  const {rows}=await pool.query(`SELECT ${lifestyleColumns} FROM lifestyle_entry WHERE id=$1`,[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Lifestyle entry not found.'});
  res.json({entry:rows[0]});
 }catch(e){console.error('Lifestyle lookup failed:',e.message);res.status(503).json({error:'Unable to load lifestyle entry. Check database connection and migration.'});}
});
app.post('/api/lifestyle',async(req,res)=>{
 const result=validateLifestyleEntry(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const entry=result.entry;
 try{
  const {rows}=await pool.query(`INSERT INTO lifestyle_entry (entry_date,sleep_hours,stress_level,illness_notes,general_notes) VALUES ($1,$2,$3,$4,$5) RETURNING ${lifestyleColumns}`,[entry.entry_date,entry.sleep_hours,entry.stress_level,entry.illness_notes,entry.general_notes]);
  res.status(201).json({entry:rows[0]});
 }catch(e){
  if(e.code==='23505')return res.status(409).json({error:'A lifestyle entry already exists for this date. Edit the existing entry instead.'});
  console.error('Lifestyle creation failed:',e.message);
  res.status(503).json({error:'Unable to save lifestyle entry. Check database connection and apply the Phase 5.1 migration.'});
 }
});
app.put('/api/lifestyle/:id',async(req,res)=>{
 if(!validateLifestyleId(req.params.id))return res.status(400).json({error:'Invalid lifestyle entry ID.'});
 const result=validateLifestyleEntry(req.body);
 if(!result.valid)return res.status(400).json({error:result.error});
 const entry=result.entry;
 try{
  const {rows}=await pool.query(`UPDATE lifestyle_entry SET entry_date=$1,sleep_hours=$2,stress_level=$3,illness_notes=$4,general_notes=$5,updated_at=NOW() WHERE id=$6 RETURNING ${lifestyleColumns}`,[entry.entry_date,entry.sleep_hours,entry.stress_level,entry.illness_notes,entry.general_notes,req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Lifestyle entry not found.'});
  res.json({entry:rows[0]});
 }catch(e){
  if(e.code==='23505')return res.status(409).json({error:'A lifestyle entry already exists for the selected date. Edit that entry instead.'});
  console.error('Lifestyle update failed:',e.message);
  res.status(503).json({error:'Unable to update lifestyle entry. Check database connection and migration.'});
 }
});
app.delete('/api/lifestyle/:id',async(req,res)=>{
 if(!validateLifestyleId(req.params.id))return res.status(400).json({error:'Invalid lifestyle entry ID.'});
 try{
  const {rows}=await pool.query('DELETE FROM lifestyle_entry WHERE id=$1 RETURNING id',[req.params.id]);
  if(!rows.length)return res.status(404).json({error:'Lifestyle entry not found.'});
  res.json({deleted:true,id:rows[0].id});
 }catch(e){console.error('Lifestyle deletion failed:',e.message);res.status(503).json({error:'Unable to delete lifestyle entry. Check database connection and migration.'});}
});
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
