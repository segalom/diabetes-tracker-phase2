import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActions,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  Grid,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import {
  createActivity,
  deleteActivity,
  listActivities,
  updateActivity,
} from './services/activityApi.js';

const activityTypes = [
  ['walking', 'Walking'],
  ['running', 'Running'],
  ['cycling', 'Cycling'],
  ['swimming', 'Swimming'],
  ['gym', 'Gym'],
  ['gardening', 'Gardening'],
  ['other', 'Other'],
];
const intensities = [
  ['light', 'Light'],
  ['moderate', 'Moderate'],
  ['vigorous', 'Vigorous'],
];

const validDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const subtractDays = (date, count) => {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(year, month - 1, day);
  result.setDate(result.getDate() - count);
  return `${result.getFullYear()}-${String(result.getMonth() + 1).padStart(2, '0')}-${String(result.getDate()).padStart(2, '0')}`;
};

const currentTime = () => {
  const date = new Date();
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const emptyActivity = () => ({
  entry_date: today(),
  activity_type: '',
  start_time: currentTime(),
  duration_minutes: '',
  intensity: '',
  notes: '',
});

function SummaryCard({ label, value, unit }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h5" sx={{ mt: 1 }}>
        {value === null || value === undefined ? 'No records' : Number(value).toFixed(label === 'Average session duration' ? 1 : 0)}
        {value !== null && value !== undefined && <Typography component="span" variant="body2" color="text.secondary"> {unit}</Typography>}
      </Typography>
    </Paper>
  );
}

export default function Activity() {
  const initialEnd = today();
  const initialFilters = { startDate: subtractDays(initialEnd, 29), endDate: initialEnd };
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [form, setForm] = useState(emptyActivity);
  const [editingId, setEditingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const refresh = useCallback(async (queryFilters) => {
    setLoading(true);
    setError('');
    try {
      const result = await listActivities(queryFilters);
      setRecords(Array.isArray(result.records) ? result.records : []);
      setSummary(result.summary || null);
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load activity history. Check the API and database.');
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh(appliedFilters);
  }, [appliedFilters, refresh]);

  const changeForm = (event) => {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setMessage('');
  };

  const applyFilters = () => {
    if (!validDate(filters.startDate) || !validDate(filters.endDate) || filters.startDate > filters.endDate) {
      setError('Select valid dates. The start date must not be after the end date.');
      return;
    }
    setError('');
    setAppliedFilters({ ...filters });
  };

  const editRecord = (record) => {
    setEditingId(record.id);
    setForm({
      entry_date: record.entry_date,
      activity_type: record.activity_type,
      start_time: record.start_time.slice(0, 5),
      duration_minutes: String(record.duration_minutes),
      intensity: record.intensity,
      notes: record.notes || '',
    });
    setError('');
    setMessage('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyActivity());
    setMessage('');
  };

  const saveActivity = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const payload = {
        ...form,
        duration_minutes: Number(form.duration_minutes),
        notes: form.notes,
      };
      if (editingId) {
        await updateActivity(editingId, payload);
      } else {
        await createActivity(payload);
      }
      setEditingId(null);
      setForm(emptyActivity());
      setMessage(editingId ? 'Activity record updated.' : 'Activity recorded.');
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to save activity. Check the API and database.');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await deleteActivity(deleteTarget.id);
      setMessage('Activity record deleted.');
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) cancelEdit();
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to delete activity. Check the API and database.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Physical activity</Typography>
        <Typography color="text.secondary">
          Record activity sessions and review totals calculated only from saved entries.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}

      <Paper component="form" onSubmit={saveActivity} sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">{editingId ? 'Edit activity session' : 'Record activity session'}</Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required type="date" name="entry_date" label="Date" value={form.entry_date} onChange={changeForm} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required select name="activity_type" label="Activity type" value={form.activity_type} onChange={changeForm}>
                {activityTypes.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required type="time" name="start_time" label="Start time" value={form.start_time} onChange={changeForm} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required type="number" name="duration_minutes" label="Duration (minutes)" value={form.duration_minutes} onChange={changeForm} slotProps={{ htmlInput: { min: 1, max: 1440, step: 1 } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required select name="intensity" label="Intensity" value={form.intensity} onChange={changeForm}>
                {intensities.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth multiline minRows={2} name="notes" label="Notes" value={form.notes} onChange={changeForm} inputProps={{ maxLength: 2000 }} />
            </Grid>
          </Grid>
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Save changes' : 'Record activity'}
            </Button>
            {editingId && <Button type="button" onClick={cancelEdit} disabled={busy}>Cancel edit</Button>}
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">Activity summary and history</Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth type="date" label="From" value={filters.startDate} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth type="date" label="Through" value={filters.endDate} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Button type="button" variant="outlined" onClick={applyFilters} disabled={loading}>Apply date range</Button>
            </Grid>
          </Grid>

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <SummaryCard label="Recorded activity" value={summary?.totalMinutes ?? null} unit="minutes" />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <SummaryCard label="Activity sessions" value={summary?.sessionCount ?? null} unit="sessions" />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <SummaryCard label="Average session duration" value={summary?.averageSessionMinutes ?? null} unit="minutes" />
            </Grid>
          </Grid>

          {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>Loading activity history…</Typography></Stack>}
          {!loading && !records.length && !error && <Alert severity="info">No activity records match this date range.</Alert>}
          {!loading && Boolean(records.length) && (
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="subtitle1" sx={{ mb: 1 }}>Daily recorded minutes</Typography>
                <Stack spacing={1}>
                  {summary.dailyMinutes.map((day) => (
                    <Paper key={day.entryDate} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography>{day.entryDate}: {day.totalMinutes} minutes · {day.sessionCount} sessions</Typography>
                    </Paper>
                  ))}
                </Stack>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Typography variant="subtitle1" sx={{ mb: 1 }}>Weekly recorded minutes (weeks start Monday)</Typography>
                <Stack spacing={1}>
                  {summary.weeklyMinutes.map((week) => (
                    <Paper key={week.weekStart} variant="outlined" sx={{ p: 1.5 }}>
                      <Typography>Week of {week.weekStart}: {week.totalMinutes} minutes · {week.sessionCount} sessions</Typography>
                    </Paper>
                  ))}
                </Stack>
              </Grid>
            </Grid>
          )}

          <Divider />
          <Typography color="text.secondary">Recorded sessions in this date range: {records.length}</Typography>
          {!loading && records.map((record) => (
            <Card key={record.id} variant="outlined">
              <CardContent>
                <Stack spacing={0.75}>
                  <Typography variant="h6">{activityTypes.find(([value]) => value === record.activity_type)?.[1] || record.activity_type}</Typography>
                  <Typography color="text.secondary">{record.entry_date} at {record.start_time}</Typography>
                  <Typography>Duration: {record.duration_minutes} minutes · Intensity: {record.intensity}</Typography>
                  {record.notes && <Typography sx={{ whiteSpace: 'pre-wrap' }}>Notes: {record.notes}</Typography>}
                </Stack>
              </CardContent>
              <CardActions>
                <Button type="button" onClick={() => editRecord(record)} disabled={busy}>Edit</Button>
                <Button type="button" color="error" onClick={() => setDeleteTarget(record)} disabled={busy}>Delete</Button>
              </CardActions>
            </Card>
          ))}
        </Stack>
      </Paper>

      <Dialog open={Boolean(deleteTarget)} onClose={() => !busy && setDeleteTarget(null)}>
        <DialogTitle>Delete activity record?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will delete the {deleteTarget?.activity_type} session recorded for {deleteTarget?.entry_date}. Other records remain unchanged.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)} disabled={busy}>Cancel</Button>
          <Button color="error" onClick={confirmDelete} disabled={busy}>{busy ? 'Deleting…' : 'Delete'}</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
