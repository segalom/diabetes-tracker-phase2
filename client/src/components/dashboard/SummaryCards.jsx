import { Card, CardContent, Grid, Typography } from '@mui/material';

const cards = [
  ['Average glucose', 'averageGlucose', 'mmol/L', 1],
  ['Lowest glucose', 'lowestGlucose', 'mmol/L', 1],
  ['Highest glucose', 'highestGlucose', 'mmol/L', 1],
  ['Average daily carbohydrates', 'averageCarbs', 'g', 1, 'Across days with recorded meal foods'],
  ['Total recorded insulin', 'totalInsulin', 'units', 2],
  ['Days with recorded data', 'daysWithData', 'days', 0],
  ['Glucose measurements', 'glucoseMeasurements', 'readings', 0],
  ['Insulin administrations', 'insulinAdministrations', 'administrations', 0],
];

export default function SummaryCards({ summary }) {
  return (
    <Grid container spacing={2}>
      {cards.map(([label, key, unit, decimals, note]) => {
        const value = summary[key];
        const shown = value === null || value === undefined
          ? 'No records'
          : Number(value).toFixed(decimals);
        return (
          <Grid key={key} size={{ xs: 6, sm: 4, md: 3 }}>
            <Card variant="outlined" sx={{ height: '100%' }}>
              <CardContent>
                <Typography color="text.secondary" variant="body2">{label}</Typography>
                <Typography variant="h5" sx={{ mt: 1 }}>
                  {shown}
                  {value !== null && value !== undefined && (
                    <Typography component="span" color="text.secondary" variant="body2"> {unit}</Typography>
                  )}
                </Typography>
                {note && <Typography variant="caption" color="text.secondary">{note}</Typography>}
              </CardContent>
            </Card>
          </Grid>
        );
      })}
    </Grid>
  );
}
