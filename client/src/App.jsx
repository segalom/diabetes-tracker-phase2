import { BrowserRouter,Routes,Route,Link } from 'react-router-dom';
import {AppBar,Toolbar,Typography,Button,Container,CssBaseline,ThemeProvider,createTheme} from '@mui/material';
import DailyEntry from './DailyEntry.jsx';
import Dashboard from './Dashboard.jsx';
const theme=createTheme({palette:{primary:{main:'#176b78'}}});
export default function App(){return <ThemeProvider theme={theme}><CssBaseline/><BrowserRouter><AppBar position="static"><Toolbar><Typography variant="h6" sx={{flexGrow:1}}>Diabetes tracker: Phase 2</Typography><Button color="inherit" component={Link} to="/">Dashboard</Button><Button color="inherit" component={Link} to="/entry">Entry</Button></Toolbar></AppBar><Container maxWidth="lg" sx={{py:3}}><Routes><Route path="/" element={<Dashboard/>}/><Route path="/entry" element={<DailyEntry/>}/></Routes><Typography sx={{mt:4}} variant="caption" color="text.secondary">Personal record keeping only. Carb estimates must be verified; this app does not recommend treatment or insulin dosing.</Typography></Container></BrowserRouter></ThemeProvider>;}
