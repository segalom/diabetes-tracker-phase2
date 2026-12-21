import { Grid, MenuItem, Paper, TextField } from '@mui/material';
import { insulinCategories, meals } from '../../utils/analyticsHelpers.js';

const periods = [
  ['7', 'Last 7 days'],
  ['14', 'Last 14 days'],
  ['30', 'Last 30 days'],
  ['90', 'Last 90 days'],
  ['custom', 'Custom range'],
];

export default function DashboardFilters({ filters, insulinNames, onChange }) {
  return (
    <Paper sx={{ p: 2 }}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField select fullWidth label="Reporting period" value={filters.period} onChange={(event) => onChange({ period: event.target.value })}>
            {periods.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
          </TextField>
        </Grid>
        {filters.period === 'custom' && (
          <>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField fullWidth type="date" label="Start date" value={filters.startDate} onChange={(event) => onChange({ startDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 2 }}>
              <TextField fullWidth type="date" label="End date" value={filters.endDate} onChange={(event) => onChange({ endDate: event.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
          </>
        )}
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField select fullWidth label="Meal" value={filters.meal} onChange={(event) => onChange({ meal: event.target.value })}>
            <MenuItem value="all">All meals</MenuItem>
            {meals.map((meal) => <MenuItem key={meal} value={meal}>{meal}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField select fullWidth label="Glucose readings" value={filters.reading} onChange={(event) => onChange({ reading: event.target.value })}>
            <MenuItem value="all">All readings</MenuItem>
            <MenuItem value="before">Before meals</MenuItem>
            <MenuItem value="after">After meals</MenuItem>
            <MenuItem value="bedtime">Bedtime</MenuItem>
            <MenuItem value="overnight">Overnight</MenuItem>
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField select fullWidth label="Insulin category" value={filters.insulinCategory} onChange={(event) => onChange({ insulinCategory: event.target.value })}>
            <MenuItem value="all">All insulin</MenuItem>
            {insulinCategories.map((category) => <MenuItem key={category} value={category}>{category}</MenuItem>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 2 }}>
          <TextField select fullWidth label="Insulin name" value={filters.insulinName} onChange={(event) => onChange({ insulinName: event.target.value })}>
            <MenuItem value="all">All names</MenuItem>
            {insulinNames.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
          </TextField>
        </Grid>
      </Grid>
    </Paper>
  );
}
