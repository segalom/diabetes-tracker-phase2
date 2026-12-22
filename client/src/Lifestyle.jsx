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
  createLifestyleEntry,
  deleteLifestyleEntry,
  listLifestyleEntries,
  updateLifestyleEntry,
} from './services/lifestyleApi.js';

const stressOptions = [
  [1, '1 — Very low'],
  [2, '2 — Low'],
  [3, '3 — Moderate'],
  [4, '4 — High'],
  [5, '5 — Very high'],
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

const emptyEntry = () => ({
  entry_date: today(),
  sleep_hours: '',
  stress_level: '',
  illness_notes: '',
  general_notes: '',
});

export default function Lifestyle() {
  const end = today();
  const initialFilters = { startDate: subtractDays(end, 29), endDate: end };
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [form, setForm] = useState(emptyEntry);
  const [entries, setEntries] = useState([]);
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
      const result = await listLifestyleEntries(queryFilters);
      setEntries(Array.isArray(result.entries) ? result.entries : []);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load lifestyle history. Check the API and database.');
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

  const editEntry = (entry) => {
    setEditingId(entry.id);
    setForm({
      entry_date: entry.entry_date,
      sleep_hours: entry.sleep_hours ?? '',
      stress_level: entry.stress_level ?? '',
      illness_notes: entry.illness_notes || '',
      general_notes: entry.general_notes || '',
    });
    setError('');
    setMessage('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyEntry());
    setMessage('');
  };

  const saveEntry = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    const hasContent = form.sleep_hours !== ''
      || form.stress_level !== ''
      || form.illness_notes.trim()
      || form.general_notes.trim();
    if (!hasContent) {
      setError('Enter sleep, stress, illness observations, or a general note before saving.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        ...form,
        sleep_hours: form.sleep_hours === '' ? null : form.sleep_hours,
        stress_level: form.stress_level === '' ? null : Number(form.stress_level),
      };
      if (editingId) {
        await updateLifestyleEntry(editingId, payload);
      } else {
        await createLifestyleEntry(payload);
      }
      setEditingId(null);
      setForm(emptyEntry());
      setMessage(editingId ? 'Lifestyle entry updated.' : 'Lifestyle entry saved.');
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to save lifestyle entry. Check the API and database.');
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
      await deleteLifestyleEntry(deleteTarget.id);
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) cancelEdit();
      setMessage('Lifestyle entry deleted.');
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to delete lifestyle entry. Check the API and database.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Lifestyle notes</Typography>
        <Typography color="text.secondary">
          Add daily observations about sleep, self-reported stress, illness, symptoms, or changes in routine. Notes are not analyzed to diagnose illness.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}

      <Paper component="form" onSubmit={saveEntry} sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">{editingId ? 'Edit daily lifestyle entry' : 'Record daily lifestyle entry'}</Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required type="date" name="entry_date" label="Date" value={form.entry_date} onChange={changeForm} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth type="number" name="sleep_hours" label="Hours slept (optional)" value={form.sleep_hours} onChange={changeForm} slotProps={{ htmlInput: { min: 0, max: 24, step: 0.01 } }} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth select name="stress_level" label="Stress level — subjective self-assessment (optional)" value={form.stress_level} onChange={changeForm}>
                <MenuItem value="">Not recorded</MenuItem>
                {stressOptions.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth multiline minRows={2} name="illness_notes" label="Illness, symptoms, routine changes, or other observations (optional)" value={form.illness_notes} onChange={changeForm} inputProps={{ maxLength: 5000 }} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth multiline minRows={2} name="general_notes" label="General notes (optional)" value={form.general_notes} onChange={changeForm} inputProps={{ maxLength: 5000 }} />
            </Grid>
          </Grid>
          <Typography variant="body2" color="text.secondary">
            Stress is self-reported and subjective. Each date has one daily entry; add at least one field before saving.
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Save changes' : 'Save lifestyle entry'}
            </Button>
            {editingId && <Button type="button" onClick={cancelEdit} disabled={busy}>Cancel edit</Button>}
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">Lifestyle history</Typography>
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
          <Divider />
          <Typography color="text.secondary">Daily entries in this date range: {entries.length}</Typography>
          {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>Loading lifestyle history…</Typography></Stack>}
          {!loading && !entries.length && !error && <Alert severity="info">No lifestyle entries match this date range.</Alert>}
          {!loading && entries.map((entry) => (
            <Card key={entry.id} variant="outlined">
              <CardContent>
                <Stack spacing={0.75}>
                  <Typography variant="h6">{entry.entry_date}</Typography>
                  {entry.sleep_hours !== null && <Typography>Sleep recorded: {entry.sleep_hours} hours</Typography>}
                  {entry.stress_level !== null && <Typography>Subjective stress: {stressOptions.find(([value]) => value === entry.stress_level)?.[1] || entry.stress_level}</Typography>}
                  {entry.illness_notes && <Typography sx={{ whiteSpace: 'pre-wrap' }}>Illness and routine observations: {entry.illness_notes}</Typography>}
                  {entry.general_notes && <Typography sx={{ whiteSpace: 'pre-wrap' }}>General notes: {entry.general_notes}</Typography>}
                </Stack>
              </CardContent>
              <CardActions>
                <Button type="button" onClick={() => editEntry(entry)} disabled={busy}>Edit</Button>
                <Button type="button" color="error" onClick={() => setDeleteTarget(entry)} disabled={busy}>Delete</Button>
              </CardActions>
            </Card>
          ))}
        </Stack>
      </Paper>

      <Dialog open={Boolean(deleteTarget)} onClose={() => !busy && setDeleteTarget(null)}>
        <DialogTitle>Delete lifestyle entry?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will delete the daily lifestyle entry for {deleteTarget?.entry_date}. Other records remain unchanged.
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
