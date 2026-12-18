import {useEffect,useMemo,useState} from 'react';
import axios from 'axios';
import {Alert,Box,Button,Divider,Grid,MenuItem,Paper,Stack,TextField,Typography} from '@mui/material';
const glucose=[['breakfast_before','Before breakfast'],['breakfast_after','2 hours after breakfast'],['lunch_before','Before lunch'],['lunch_after','2 hours after lunch'],['dinner_before','Before dinner'],['dinner_after','2 hours after dinner'],['bedtime','Bedtime'],['overnight','Overnight']];
const meals=['breakfast','lunch','dinner'];
const units=['g','kg','ml','litre','cup','tbsp','tsp','slice','piece','portion'];
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const empty=date=>({entry_date:date,...Object.fromEntries(glucose.map(([k])=>[k,''])),notes:'',foods:[]});
const newFood=meal=>({key:`${Date.now()}-${Math.random()}`,meal_type:meal,food_name:'',amount:'',unit:'g',carbs_g:''});
export default function DailyEntry(){
 const [form,setForm]=useState(()=>empty(today())),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[loadFailed,setLoadFailed]=useState(false);
 const date=form.entry_date;
 useEffect(()=>{let active=true;setLoading(true);setLoadFailed(false);setError('');setMessage('');axios.get(`/api/logs/${date}`).then(({data})=>{if(active)setForm(data?{...empty(date),...data,foods:(data.foods||[]).map((f,i)=>({...f,key:`saved-${i}`,amount:String(f.amount),carbs_g:String(f.carbs_g)}))}:empty(date))}).catch(()=>{if(active){setLoadFailed(true);setError('Unable to load this date. Saving is disabled to protect previously recorded foods. Check the API connection.')}}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[date]);
 const change=e=>{setForm(p=>({...p,[e.target.name]:e.target.value}));setMessage('')};
 const foodChange=(key,field,value)=>{setForm(p=>({...p,foods:p.foods.map(f=>f.key===key?{...f,[field]:value}:f)}));setMessage('')};
 const addFood=meal=>setForm(p=>({...p,foods:[...p.foods,newFood(meal)]}));
 const removeFood=key=>setForm(p=>({...p,foods:p.foods.filter(f=>f.key!==key)}));
 const totals=useMemo(()=>Object.fromEntries(meals.map(m=>[m,form.foods.filter(f=>f.meal_type===m).reduce((s,f)=>s+(Number(f.carbs_g)||0),0)])),[form.foods]);
 const save=async e=>{e.preventDefault();setError('');setMessage('');const data={...form,foods:[]};
   for(const [k,label] of glucose){if(String(form[k]??'').trim()===''){data[k]=null;continue}const text=String(form[k]);const n=Number(text);if(!/^\d+(\.\d)?$/.test(text)||n<0.1||n>60){setError(`Invalid ${label}: enter 0.1 to 60.0 mmol/L with one decimal place.`);return}data[k]=n;}
   for(const f of form.foods){const amount=Number(f.amount),carbs=Number(f.carbs_g);if(!f.food_name.trim()||!f.amount||!f.carbs_g&&f.carbs_g!=='0'||!Number.isFinite(amount)||!Number.isFinite(carbs)||amount<=0||amount>100000||carbs<0||carbs>10000||!/^\d+(\.\d{1,2})?$/.test(String(f.amount))||!/^\d+(\.\d{1,2})?$/.test(String(f.carbs_g))){setError('Complete each food with a name, positive amount and non-negative carbohydrate total (maximum 2 decimals).');return}data.foods.push({meal_type:f.meal_type,food_name:f.food_name.trim(),amount,unit:f.unit,carbs_g:carbs});}
   setBusy(true);try{await axios.post('/api/logs',data);setMessage('Saved daily glucose and meal foods to PostgreSQL. Entering the same date updates both.')}catch(err){setError(err.response?.data?.error||'Save failed. Check API and database.')}finally{setBusy(false)};
 };
 return <Paper sx={{p:{xs:2,md:4}}}><Typography variant="h4" gutterBottom>Daily log</Typography><Typography color="text.secondary">Enter measured glucose in mmol/L. Carbohydrate amounts are for the portion eaten, not per 100 g.</Typography>
 {error&&<Alert severity="error" sx={{my:2}}>{error}</Alert>}{message&&<Alert severity="success" sx={{my:2}}>{message}</Alert>}
 <Box component="form" onSubmit={save}><Stack spacing={3}><TextField type="date" name="entry_date" label="Date" value={date} onChange={change} slotProps={{inputLabel:{shrink:true}}} required sx={{maxWidth:220}}/>
 <Typography variant="h6">Glucose readings</Typography><Grid container spacing={2}>{glucose.map(([k,label])=><Grid key={k} size={{xs:12,sm:6,md:3}}><TextField fullWidth label={label} name={k} type="number" value={form[k]??''} onChange={change} slotProps={{htmlInput:{min:0.1,max:60,step:0.1}}}/></Grid>)}</Grid>
 {meals.map(meal=><Box key={meal}><Divider sx={{mb:2}}/><Stack direction={{xs:'column',sm:'row'}} justifyContent="space-between" alignItems={{sm:'center'}} spacing={1} sx={{mb:2}}><Typography variant="h6" sx={{textTransform:'capitalize'}}>{meal} • {totals[meal].toFixed(1)} g carbs</Typography><Button type="button" variant="outlined" onClick={()=>addFood(meal)}>+ Add food</Button></Stack>
 {form.foods.filter(f=>f.meal_type===meal).map(f=><Grid key={f.key} container spacing={1} alignItems="center" sx={{mb:2}}>
 <Grid size={{xs:12,sm:4}}><TextField fullWidth label="Food" value={f.food_name} onChange={e=>foodChange(f.key,'food_name',e.target.value)} inputProps={{maxLength:150}}/></Grid>
 <Grid size={{xs:5,sm:2}}><TextField fullWidth label="Amount" type="number" value={f.amount} onChange={e=>foodChange(f.key,'amount',e.target.value)} slotProps={{htmlInput:{min:0.01,step:0.01}}}/></Grid>
 <Grid size={{xs:7,sm:2}}><TextField select fullWidth label="Unit" value={f.unit} onChange={e=>foodChange(f.key,'unit',e.target.value)}>{units.map(u=><MenuItem key={u} value={u}>{u}</MenuItem>)}</TextField></Grid>
 <Grid size={{xs:7,sm:2}}><TextField fullWidth label="Carbs (g)" type="number" value={f.carbs_g} onChange={e=>foodChange(f.key,'carbs_g',e.target.value)} slotProps={{htmlInput:{min:0,step:0.01}}}/></Grid>
 <Grid size={{xs:5,sm:2}}><Button type="button" color="error" onClick={()=>removeFood(f.key)}>Remove</Button></Grid>
 </Grid>)}</Box>)}
 <Typography variant="h6">Daily carbohydrates: {(totals.breakfast+totals.lunch+totals.dinner).toFixed(1)} g</Typography>
 <TextField label="Notes" name="notes" value={form.notes??''} onChange={change} multiline rows={3} inputProps={{maxLength:2000}}/>
 <Button variant="contained" type="submit" disabled={busy||loading||loadFailed} sx={{alignSelf:'start'}}>{busy?'Saving…':'Save daily log'}</Button></Stack></Box></Paper>;
}
