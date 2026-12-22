import { BrowserRouter,Routes,Route,Link } from 'react-router-dom';
import {AppBar,Toolbar,Typography,Button,Container,CssBaseline,ThemeProvider,createTheme} from '@mui/material';
import DailyEntry from './DailyEntry.jsx';
import Dashboard from './Dashboard.jsx';
import Medications from './Medications.jsx';
import Activity from './Activity.jsx';
import HealthMeasurements from './HealthMeasurements.jsx';
import Lifestyle from './Lifestyle.jsx';
const theme=createTheme({palette:{primary:{main:'#176b78'}}});
export default function App(){return <ThemeProvider theme={theme}><CssBaseline/><BrowserRouter><AppBar position="static"><Toolbar sx={{flexWrap:{xs:'wrap',sm:'nowrap'},py:{xs:1,sm:0},'& .MuiButton-root':{px:{xs:0.75,sm:2},minWidth:{xs:'auto',sm:64}}}}><Typography variant="h6" sx={{flexGrow:1,flexBasis:{xs:'100%',sm:'auto'}}}>Diabetes Tracker</Typography><Button color="inherit" component={Link} to="/">Dashboard</Button><Button color="inherit" component={Link} to="/entry">Entry</Button><Button color="inherit" component={Link} to="/medications">Meds</Button><Button color="inherit" component={Link} to="/activity" aria-label="Activity">Activity</Button><Button color="inherit" component={Link} to="/health">Health</Button><Button color="inherit" component={Link} to="/lifestyle">Lifestyle</Button></Toolbar></AppBar><Container maxWidth="lg" sx={{py:3}}><Routes><Route path="/" element={<Dashboard/>}/><Route path="/entry" element={<DailyEntry/>}/><Route path="/medications" element={<Medications/>}/><Route path="/activity" element={<Activity/>}/><Route path="/health" element={<HealthMeasurements/>}/><Route path="/lifestyle" element={<Lifestyle/>}/></Routes><Typography sx={{mt:4}} variant="caption" color="text.secondary">Personal record keeping only. Carb estimates must be verified; this app does not recommend treatment or insulin dosing.</Typography></Container></BrowserRouter></ThemeProvider>;}
