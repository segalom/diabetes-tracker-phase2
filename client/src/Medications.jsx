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
  createMedication,
  deleteMedication,
  listMedications,
  updateMedication,
} from './services/medicationApi.js';

const categories = [
  ['oral_diabetes', 'Oral diabetes medication'],
  ['injectable_non_insulin_diabetes', 'Injectable non-insulin diabetes medication'],
  ['blood_pressure', 'Blood pressure medication'],
  ['cholesterol', 'Cholesterol medication'],
  ['other', 'Other medication'],
];

const routes = ['oral', 'subcutaneous', 'intramuscular', 'intravenous', 'topical', 'inhaled', 'other'];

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

const localDateTime = (date = new Date()) => (
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}T${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
);

const emptyMedication = () => ({
  medication_name: '',
  medication_category: '',
  dosage_amount: '',
  dosage_unit: '',
  administration_datetime: localDateTime(),
  administration_route: '',
  notes: '',
});

const formatDateTime = (value) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Invalid date' : date.toLocaleString();
};

export default function Medications() {
  const initialEnd = today();
  const initialFilters = {
    startDate: subtractDays(initialEnd, 29),
    endDate: initialEnd,
    medicationName: '',
  };
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [records, setRecords] = useState([]);
  const [count, setCount] = useState(0);
  const [form, setForm] = useState(emptyMedication);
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
      const result = await listMedications(queryFilters);
      setRecords(Array.isArray(result.records) ? result.records : []);
      setCount(Number(result.count) || 0);
      return true;
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load medication history. Check the API and database.');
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
    if (filters.medicationName.length > 150) {
      setError('Medication name filter must be at most 150 characters.');
      return;
    }
    setError('');
    setAppliedFilters({ ...filters });
  };

  const editRecord = (record) => {
    setEditingId(record.id);
    setForm({
      medication_name: record.medication_name,
      medication_category: record.medication_category,
      dosage_amount: String(record.dosage_amount),
      dosage_unit: record.dosage_unit,
      administration_datetime: localDateTime(new Date(record.administration_datetime)),
      administration_route: record.administration_route,
      notes: record.notes || '',
    });
    setMessage('');
    setError('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyMedication());
    setMessage('');
  };

  const saveMedication = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const payload = {
        ...form,
        medication_name: form.medication_name.trim(),
        dosage_amount: form.dosage_amount,
        dosage_unit: form.dosage_unit.trim(),
        administration_datetime: new Date(form.administration_datetime).toISOString(),
        administration_route: form.administration_route.trim(),
      };
      if (editingId) {
        await updateMedication(editingId, payload);
      } else {
        await createMedication(payload);
      }
      setEditingId(null);
      setForm(emptyMedication());
      setMessage(editingId ? 'Medication record updated.' : 'Medication administration recorded.');
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to save medication record. Check the API and database.');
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
      await deleteMedication(deleteTarget.id);
      setRecords((current) => current.filter((record) => record.id !== deleteTarget.id));
      setCount((current) => Math.max(0, current - 1));
      if (editingId === deleteTarget.id) cancelEdit();
      setMessage('Medication record deleted.');
      setDeleteTarget(null);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to delete medication record. Check the API and database.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2.5}>
      <Box>
        <Typography variant="h4">Medication tracking</Typography>
        <Typography color="text.secondary">
          Record medication administrations for personal history. This tool does not suggest medications, schedules, or doses.
        </Typography>
      </Box>

      {error && <Alert severity="error">{error}</Alert>}
      {message && <Alert severity="success">{message}</Alert>}

      <Paper component="form" onSubmit={saveMedication} sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">{editingId ? 'Edit medication record' : 'Record medication administration'}</Typography>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required name="medication_name" label="Medication name" value={form.medication_name} onChange={changeForm} inputProps={{ maxLength: 150 }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth required select name="medication_category" label="Category" value={form.medication_category} onChange={changeForm}>
                {categories.map(([value, label]) => <MenuItem key={value} value={value}>{label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 2 }}>
              <TextField fullWidth required name="dosage_amount" label="Amount" type="number" value={form.dosage_amount} onChange={changeForm} slotProps={{ htmlInput: { min: 0.0001, max: 99999999, step: 0.0001 } }} />
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 2 }}>
              <TextField fullWidth required name="dosage_unit" label="Unit" value={form.dosage_unit} onChange={changeForm} inputProps={{ maxLength: 30 }} placeholder="e.g. mg, mL, tablet" />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required name="administration_datetime" label="Administration date and time" type="datetime-local" value={form.administration_datetime} onChange={changeForm} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField fullWidth required select name="administration_route" label="Administration route" value={form.administration_route} onChange={changeForm}>
                {routes.map((route) => <MenuItem key={route} value={route}>{route}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth multiline minRows={2} name="notes" label="Notes" value={form.notes} onChange={changeForm} inputProps={{ maxLength: 2000 }} />
            </Grid>
          </Grid>
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Save changes' : 'Record administration'}
            </Button>
            {editingId && <Button type="button" onClick={cancelEdit} disabled={busy}>Cancel edit</Button>}
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">Medication history</Typography>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth type="date" label="From" value={filters.startDate} onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth type="date" label="Through" value={filters.endDate} onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <TextField fullWidth label="Filter by medication" value={filters.medicationName} onChange={(event) => setFilters((current) => ({ ...current, medicationName: event.target.value }))} inputProps={{ maxLength: 150 }} />
            </Grid>
          </Grid>
          <Button type="button" variant="outlined" onClick={applyFilters} disabled={loading} sx={{ alignSelf: 'start' }}>Apply filters</Button>
          <Divider />
          <Typography color="text.secondary">Administrations in this filtered history: {count}</Typography>
          {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>Loading medication history…</Typography></Stack>}
          {!loading && !records.length && !error && <Alert severity="info">No medication administrations match these filters.</Alert>}
          {!loading && records.map((record) => (
            <Card key={record.id} variant="outlined">
              <CardContent>
                <Stack spacing={0.75}>
                  <Typography variant="h6">{record.medication_name}</Typography>
                  <Typography color="text.secondary">
                    {categories.find(([value]) => value === record.medication_category)?.[1] || record.medication_category}
                    {' · '}{formatDateTime(record.administration_datetime)}
                  </Typography>
                  <Typography>Recorded amount: {record.dosage_amount} {record.dosage_unit}</Typography>
                  <Typography>Route: {record.administration_route}</Typography>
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
        <DialogTitle>Delete medication record?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will delete this administration record for {deleteTarget?.medication_name}. Other records will remain unchanged.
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
