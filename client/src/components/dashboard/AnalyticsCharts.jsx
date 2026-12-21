import { useState } from 'react';
import {
  Alert,
  Box,
  Checkbox,
  FormControlLabel,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Cell,
  Legend,
  Line,
  LineChart,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { glucoseSeries, insulinCategories, meals } from '../../utils/analyticsHelpers.js';

const colors = { breakfast: '#176b78', lunch: '#7c4dff', dinner: '#ef6c00' };
const categoryColors = { basal: '#176b78', bolus: '#7c4dff', correction: '#ef6c00', other: '#607d8b' };
const displayDate = (date) => date ? date.slice(5) : '';

function Panel({ title, description, children }) {
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.5, sm: 2 }, minWidth: 0 }}>
      <Typography variant="h6">{title}</Typography>
      {description && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>{description}</Typography>}
      {children}
    </Paper>
  );
}

function EmptyChart({ children = 'No matching records for this period.' }) {
  return <Alert severity="info" sx={{ my: 2 }}>{children}</Alert>;
}

function ChartFrame({ children, height = 300 }) {
  return <Box sx={{ width: '100%', height, minWidth: 0 }}>{children}</Box>;
}

export function GlucoseTrendChart({ data, series }) {
  const [visible, setVisible] = useState(() => Object.fromEntries(series.map(({ key }) => [key, true])));
  const shown = series.filter(({ key }) => visible[key] !== false);
  return (
    <Panel title="Glucose trends" description="Daily values are plotted on their recorded date; missing readings remain gaps. Click a label to show or hide a series.">
      {!data.length || !series.length ? <EmptyChart /> : (
        <>
          <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.5} sx={{ mb: 1 }}>
            {series.map((item) => (
              <FormControlLabel
                key={item.key}
                sx={{ mr: 1 }}
                control={<Checkbox size="small" checked={visible[item.key] !== false} onChange={(event) => setVisible((previous) => ({ ...previous, [item.key]: event.target.checked }))} />}
                label={<Typography variant="caption" sx={{ color: item.color }}>{item.label}</Typography>}
              />
            ))}
          </Stack>
          <ChartFrame>
            <ResponsiveContainer>
              <LineChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tickFormatter={displayDate} minTickGap={24} />
                <YAxis width={48} label={{ value: 'mmol/L', angle: -90, position: 'insideLeft' }} />
                <Tooltip labelFormatter={(label) => `Date: ${label}`} formatter={(value, name) => [`${Number(value).toFixed(1)} mmol/L`, series.find((item) => item.key === name)?.label ?? name]} />
                {shown.map((item) => <Line key={item.key} type="linear" dataKey={item.key} name={item.label} stroke={item.color} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5 }} connectNulls={false} isAnimationActive={false} />)}
              </LineChart>
            </ResponsiveContainer>
          </ChartFrame>
        </>
      )}
    </Panel>
  );
}

function ScatterDetails({ active, payload }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <Paper sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2">{point.date} · {point.meal}</Typography>
      <Typography variant="body2">Carbohydrates: {point.carbs.toFixed(1)} g</Typography>
      {point.beforeGlucose !== null && <Typography variant="body2">Before-meal glucose: {point.beforeGlucose.toFixed(1)} mmol/L</Typography>}
      <Typography variant="body2">After-meal glucose: {point.glucose.toFixed(1)} mmol/L</Typography>
      <Typography variant="body2">
        Associated insulin: {point.insulinCount ? `${point.insulinUnits.toFixed(2)} units (${point.insulinCount} records)` : 'No associated record'}
      </Typography>
      {point.insulinCount > 0 && <Typography variant="caption" color="text.secondary">Administration timing relative to the meal is not inferred.</Typography>}
    </Paper>
  );
}

export function CarbGlucoseScatterChart({ data }) {
  return (
    <Panel title="Carbohydrates vs post-meal glucose" description="Observational comparison only; association does not establish cause. Only meals with recorded carbohydrates and a post-meal reading are shown.">
      {!data.length ? <EmptyChart /> : (
        <ChartFrame>
          <ResponsiveContainer>
            <ScatterChart margin={{ top: 8, right: 16, bottom: 16, left: 4 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis type="number" dataKey="carbs" name="Carbohydrates" unit=" g" label={{ value: 'Carbohydrates (g)', position: 'insideBottom', offset: -8 }} />
              <YAxis type="number" dataKey="glucose" name="Post-meal glucose" unit=" mmol/L" width={55} label={{ value: 'mmol/L', angle: -90, position: 'insideLeft' }} />
              <Tooltip content={<ScatterDetails />} />
              <Legend verticalAlign="bottom" height={28} />
              {meals.map((meal) => (
                <Scatter key={meal} name={meal} data={data.filter((item) => item.meal === meal)} fill={colors[meal]} />
              ))}
            </ScatterChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </Panel>
  );
}

function MealAverageTooltip({ active, payload }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <Paper sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2" sx={{ textTransform: 'capitalize' }}>{row.meal}</Typography>
      <Typography variant="body2">Before: {row.beforeAverage === null ? 'No readings' : `${row.beforeAverage.toFixed(1)} mmol/L (${row.beforeCount})`}</Typography>
      <Typography variant="body2">After: {row.afterAverage === null ? 'No readings' : `${row.afterAverage.toFixed(1)} mmol/L (${row.afterCount})`}</Typography>
    </Paper>
  );
}

export function MealGlucoseChart({ data }) {
  const hasValues = data.some((row) => row.beforeAverage !== null || row.afterAverage !== null);
  return (
    <Panel title="Average glucose by meal" description="Pre- and post-meal averages with the number of readings shown in each tooltip.">
      {!hasValues ? <EmptyChart /> : (
        <ChartFrame>
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="meal" tick={{ textTransform: 'capitalize' }} />
              <YAxis width={48} label={{ value: 'mmol/L', angle: -90, position: 'insideLeft' }} />
              <Tooltip content={<MealAverageTooltip />} />
              <Legend verticalAlign="bottom" height={28} />
              <Bar dataKey="beforeAverage" name="Before meal" fill="#176b78" />
              <Bar dataKey="afterAverage" name="After meal" fill="#ef6c00" />
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </Panel>
  );
}

function CarbTooltip({ active, payload }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <Paper sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2">Date: {row.date}</Typography>
      {!row.hasMealRecords ? <Typography variant="body2">No meal records</Typography> : (
        <>
          {meals.map((meal) => (
            <Typography key={meal} variant="body2" sx={{ textTransform: 'capitalize' }}>
              {meal}: {!row.selectedMeals.includes(meal) ? 'Filtered out' : row[meal] === null ? 'No food records' : `${row[meal].toFixed(1)} g`}
            </Typography>
          ))}
          <Typography variant="body2">Recorded total: {row.total.toFixed(1)} g</Typography>
        </>
      )}
    </Paper>
  );
}

export function DailyCarbChart({ data }) {
  return (
    <Panel title="Daily carbohydrate intake" description="Unrecorded meal values are not interpreted as zero; days without any meal records are identified in the tooltip.">
      {!data.some((row) => row.hasMealRecords) ? <EmptyChart /> : (
        <ChartFrame>
          <ResponsiveContainer>
            <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={displayDate} minTickGap={24} />
              <YAxis width={48} label={{ value: 'Carbs (g)', angle: -90, position: 'insideLeft' }} />
              <Tooltip content={<CarbTooltip />} />
              <Legend verticalAlign="bottom" height={28} />
              <Bar dataKey="breakfast" name="Breakfast" stackId="carbs" fill="#176b78" />
              <Bar dataKey="lunch" name="Lunch" stackId="carbs" fill="#7c4dff" />
              <Bar dataKey="dinner" name="Dinner" stackId="carbs" fill="#ef6c00" />
              <Line dataKey="total" stroke="transparent" dot={false} activeDot={false} legendType="none" isAnimationActive={false}>
                <LabelList dataKey="total" position="top" formatter={(value) => value === null ? '' : `${Number(value).toFixed(1)}`} />
              </Line>
            </ComposedChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </Panel>
  );
}

function InsulinTooltip({ active, payload }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <Paper sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2">Date: {row.date}</Typography>
      {insulinCategories.filter((category) => row[category] > 0).map((category) => (
        <Typography key={category} variant="body2">{category}: {row[category].toFixed(2)} units</Typography>
      ))}
      <Typography variant="body2">Total: {row.total.toFixed(2)} units</Typography>
      <Typography variant="body2">Administrations: {row.count}</Typography>
    </Paper>
  );
}

export function InsulinTrendChart({ data }) {
  return (
    <Panel title="Insulin administration trends" description="Recorded units stacked by category; tooltips include administration counts. Filters above apply by insulin name and category.">
      {!data.length ? <EmptyChart>There are no insulin records in this reporting period.</EmptyChart> : (
        <ChartFrame>
          <ResponsiveContainer>
            <BarChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tickFormatter={displayDate} minTickGap={24} />
              <YAxis width={48} label={{ value: 'Units', angle: -90, position: 'insideLeft' }} />
              <Tooltip content={<InsulinTooltip />} />
              <Legend verticalAlign="bottom" height={28} />
              {insulinCategories.map((category) => <Bar key={category} dataKey={category} name={category} stackId="dose" fill={categoryColors[category]} />)}
            </BarChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </Panel>
  );
}

function InsulinEventTooltip({ active, payload }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  return (
    <Paper sx={{ p: 1.5, border: '1px solid', borderColor: 'divider' }}>
      <Typography variant="body2">Administered: {row.timestamp.replace('T', ' ')}</Typography>
      <Typography variant="body2">{row.insulin_name} · {row.insulin_category}</Typography>
      <Typography variant="body2">Dose: {row.dose.toFixed(2)} units</Typography>
      {row.associated_meal && <Typography variant="body2">Associated meal: {row.associated_meal}</Typography>}
    </Paper>
  );
}

export function GlucoseInsulinChart({ glucoseData, insulinEvents, series }) {
  const hasGlucose = glucoseData.some((row) => series.some(({ key }) => row[key] !== null));
  return (
    <Panel title="Glucose and insulin history" description="Coordinated charts use separate units. Glucose is recorded by date only; insulin points use the recorded administration date and time. No glucose time is inferred.">
      {!hasGlucose && !insulinEvents.length ? <EmptyChart /> : (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, lg: 6 }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Glucose (mmol/L) by recorded date</Typography>
            {!hasGlucose ? <EmptyChart /> : (
              <ChartFrame height={260}>
                <ResponsiveContainer>
                  <LineChart data={glucoseData} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={displayDate} minTickGap={20} />
                    <YAxis width={44} />
                    <Tooltip labelFormatter={(label) => `Recorded date: ${label}`} />
                    <Legend verticalAlign="bottom" height={28} />
                    {series.map((item) => <Line key={item.key} dataKey={item.key} name={item.label} stroke={item.color} connectNulls={false} dot={{ r: 2 }} isAnimationActive={false} />)}
                  </LineChart>
                </ResponsiveContainer>
              </ChartFrame>
            )}
          </Grid>
          <Grid size={{ xs: 12, lg: 6 }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Insulin events (units) by recorded administration time</Typography>
            {!insulinEvents.length ? <EmptyChart>There are no insulin administrations in this reporting period.</EmptyChart> : (
              <ChartFrame height={260}>
                <ResponsiveContainer>
                  <ComposedChart data={insulinEvents} margin={{ top: 8, right: 8, bottom: 8, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" tickFormatter={(value) => value.slice(5, 16).replace('T', ' ')} angle={-25} textAnchor="end" height={55} interval="preserveStartEnd" />
                    <YAxis width={44} label={{ value: 'Units', angle: -90, position: 'insideLeft' }} />
                    <Tooltip content={<InsulinEventTooltip />} />
                    <Bar dataKey="dose" name="Insulin dose">
                      {insulinEvents.map((event, index) => <Cell key={`${event.timestamp}-${event.insulin_name}-${index}`} fill={categoryColors[event.insulin_category]} />)}
                    </Bar>
                  </ComposedChart>
                </ResponsiveContainer>
              </ChartFrame>
            )}
          </Grid>
        </Grid>
      )}
      <Alert severity="warning" sx={{ mt: 2 }}>
        These graphs show historical associations only. They must not be used to calculate or adjust insulin doses.
      </Alert>
    </Panel>
  );
}

export function WeeklyGlucoseChart({ data, series }) {
  const hasValues = data.some((row) => series.some(({ key }) => row[key] !== null));
  return (
    <Panel title="Weekly glucose trends" description="Calendar weeks start on Monday. Incomplete weeks are included; averages exclude missing readings. Tooltips show sample counts.">
      {!hasValues ? <EmptyChart /> : (
        <ChartFrame>
          <ResponsiveContainer>
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 8, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="week" tickFormatter={displayDate} />
              <YAxis width={48} label={{ value: 'mmol/L', angle: -90, position: 'insideLeft' }} />
              <Legend verticalAlign="bottom" height={28} />
              <Tooltip formatter={(value, name, item) => [
                value === null ? 'No readings' : `${Number(value).toFixed(1)} mmol/L · ${item.payload[`${item.dataKey}_count`]} readings`,
                series.find((entry) => entry.key === name)?.label ?? name,
              ]} />
              {series.map((item) => <Line key={item.key} dataKey={item.key} name={item.label} stroke={item.color} connectNulls={false} dot={{ r: 3 }} isAnimationActive={false} />)}
            </LineChart>
          </ResponsiveContainer>
        </ChartFrame>
      )}
    </Panel>
  );
}

export function GlucoseDistributionChart({ values, thresholds, onThresholdChange }) {
  const valid = thresholds.low !== '' && thresholds.high !== ''
    && Number.isFinite(Number(thresholds.low)) && Number.isFinite(Number(thresholds.high))
    && Number(thresholds.low) < Number(thresholds.high);
  const counts = valid ? {
    below: values.filter((value) => value < Number(thresholds.low)).length,
    within: values.filter((value) => value >= Number(thresholds.low) && value <= Number(thresholds.high)).length,
    above: values.filter((value) => value > Number(thresholds.high)).length,
  } : null;
  const data = counts && values.length ? [
    { range: `Below ${thresholds.low}`, count: counts.below, color: '#607d8b' },
    { range: `${thresholds.low}–${thresholds.high}`, count: counts.within, color: '#176b78' },
    { range: `Above ${thresholds.high}`, count: counts.above, color: '#ef6c00' },
  ].map((item) => ({ ...item, percent: item.count / values.length * 100 })) : [];
  return (
    <Panel title="Glucose distribution" description="Percentage of recorded glucose measurements within the selected range. Individual measurements are not continuous glucose-monitoring Time in Range.">
      <Grid container spacing={2} sx={{ mb: 1 }}>
        <Grid size={{ xs: 6, sm: 4 }}>
          <TextField fullWidth label="Lower threshold (mmol/L)" type="number" value={thresholds.low} onChange={(event) => onThresholdChange({ ...thresholds, low: event.target.value })} slotProps={{ htmlInput: { min: 0.1, max: 60, step: 0.1 } }} />
        </Grid>
        <Grid size={{ xs: 6, sm: 4 }}>
          <TextField fullWidth label="Upper threshold (mmol/L)" type="number" value={thresholds.high} onChange={(event) => onThresholdChange({ ...thresholds, high: event.target.value })} slotProps={{ htmlInput: { min: 0.1, max: 60, step: 0.1 } }} />
        </Grid>
      </Grid>
      {!values.length ? <EmptyChart /> : !valid ? (
        <Alert severity="info">Enter personalised lower and upper thresholds (lower must be below upper) to view a distribution. No default clinical thresholds are assumed.</Alert>
      ) : (
        <>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Based on {values.length} recorded measurements.</Typography>
          <ChartFrame height={240}>
            <ResponsiveContainer>
              <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, bottom: 8, left: 12 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" domain={[0, 100]} unit="%" />
                <YAxis type="category" dataKey="range" width={130} />
                <Tooltip formatter={(value, _name, item) => [`${Number(value).toFixed(1)}% (${item.payload.count} measurements)`, 'Share']} />
                <ReferenceLine x={0} stroke="#888" />
                <Bar dataKey="percent" name="Percentage" radius={[0, 4, 4, 0]}>
                  {data.map((entry) => <Cell key={entry.range} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartFrame>
        </>
      )}
    </Panel>
  );
}
