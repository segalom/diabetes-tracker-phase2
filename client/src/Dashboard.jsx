import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Grid, Link as MuiLink, Stack, Typography } from '@mui/material';
import { Link } from 'react-router-dom';
import DashboardFilters from './components/dashboard/DashboardFilters.jsx';
import SummaryCards from './components/dashboard/SummaryCards.jsx';
import {
  CarbGlucoseScatterChart,
  DailyCarbChart,
  GlucoseDistributionChart,
  GlucoseInsulinChart,
  GlucoseTrendChart,
  InsulinTrendChart,
  MealGlucoseChart,
  WeeklyGlucoseChart,
} from './components/dashboard/AnalyticsCharts.jsx';
import { fetchAnalytics } from './services/analyticsApi.js';
import { buildAnalytics } from './utils/analyticsHelpers.js';

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const subtractDays = (date, count) => {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day));
  result.setUTCDate(result.getUTCDate() - count);
  return result.toISOString().slice(0, 10);
};

const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const initialEnd = today();

export default function Dashboard() {
  const [filters, setFilters] = useState({
    period: '30',
    startDate: subtractDays(initialEnd, 29),
    endDate: initialEnd,
    meal: 'all',
    reading: 'all',
    insulinCategory: 'all',
    insulinName: 'all',
  });
  const [thresholds, setThresholds] = useState({ low: '', high: '' });
  const [raw, setRaw] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    if (!validDate(filters.startDate) || !validDate(filters.endDate) || filters.startDate > filters.endDate) {
      setLoading(false);
      setError('Select a valid date range. The start date must not be after the end date.');
      setRaw(null);
      return () => { active = false; };
    }

    setLoading(true);
    setError('');
    fetchAnalytics(filters.startDate, filters.endDate)
      .then((data) => {
        if (active) setRaw(data);
      })
      .catch(() => {
        if (active) setError('Unable to load analytics. Check that the API and PostgreSQL are available.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [filters.startDate, filters.endDate]);

  const updateFilters = (change) => {
    setFilters((current) => {
      if (change.period && change.period !== 'custom') {
        const endDate = today();
        const days = Number(change.period);
        return {
          ...current,
          period: change.period,
          startDate: subtractDays(endDate, days - 1),
          endDate,
        };
      }
      return { ...current, ...change };
    });
  };

  const analytics = useMemo(() => buildAnalytics(raw, filters, thresholds), [raw, filters, thresholds]);
  const insulinNames = filters.insulinName !== 'all' && !analytics.insulinNames.includes(filters.insulinName)
    ? [filters.insulinName, ...analytics.insulinNames]
    : analytics.insulinNames;
  const periodDescription = `${filters.startDate} to ${filters.endDate}`;
  const glucoseValues = analytics.glucoseRows.flatMap((row) =>
    analytics.series.map(({ key }) => row[key]).filter((value) => value !== null));

  return (
    <Stack spacing={2.5}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} spacing={1}>
        <Box>
          <Typography variant="h4">Diabetes analytics dashboard</Typography>
          <Typography color="text.secondary">Reporting period: {periodDescription}</Typography>
        </Box>
        <Button component={Link} to="/entry" variant="contained">Record daily data</Button>
      </Stack>

      <DashboardFilters filters={filters} insulinNames={insulinNames} onChange={updateFilters} />
      {filters.startDate && filters.endDate && filters.startDate > filters.endDate && (
        <Alert severity="error">Start date must be on or before end date.</Alert>
      )}
      {error && <Alert severity="error">{error}</Alert>}
      {loading && (
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ py: 3 }}>
          <CircularProgress size={22} />
          <Typography>Loading analytics…</Typography>
        </Stack>
      )}
      {!loading && !error && raw && analytics.summary.daysWithData === 0 && (
        <Alert severity="info">
          No records are available in this reporting period. Add readings, meal foods, or insulin administrations in the <MuiLink component={Link} to="/entry">daily entry</MuiLink>.
        </Alert>
      )}
      {!loading && !error && raw && analytics.summary.daysWithData > 0 && (
        <>
          <SummaryCards summary={analytics.summary} />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <GlucoseTrendChart data={analytics.glucoseRows} series={analytics.series} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <CarbGlucoseScatterChart data={analytics.mealGlucose} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <MealGlucoseChart data={analytics.mealGlucoseAverages} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <DailyCarbChart data={analytics.carbRows} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <InsulinTrendChart data={analytics.insulinDaily} />
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <GlucoseDistributionChart values={glucoseValues} thresholds={thresholds} onThresholdChange={setThresholds} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <WeeklyGlucoseChart data={analytics.weekly} series={analytics.series} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <GlucoseInsulinChart glucoseData={analytics.glucoseInsulin} insulinEvents={analytics.insulinEvents} series={analytics.series} />
            </Grid>
          </Grid>
        </>
      )}
    </Stack>
  );
}
