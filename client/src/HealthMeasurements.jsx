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
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { bloodPressureApi, weightApi } from './services/measurementApi.js';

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

const emptyMeasurement = (fields) => Object.fromEntries(fields.map(({ name }) => [
  name,
  name === 'measurement_date' ? today() : name === 'measurement_time' ? currentTime() : '',
]));

const weightFields = [
  { name: 'measurement_date', label: 'Date', type: 'date', required: true, size: { xs: 12, sm: 6 } },
  { name: 'measurement_time', label: 'Time', type: 'time', required: true, size: { xs: 12, sm: 6 } },
  { name: 'weight_kg', label: 'Weight (kg)', type: 'number', required: true, size: { xs: 12, sm: 6 }, min: 0.001, max: 1000, step: 0.001 },
  { name: 'notes', label: 'Notes', type: 'text', multiline: true, size: { xs: 12 } },
];

const bloodPressureFields = [
  { name: 'measurement_date', label: 'Date', type: 'date', required: true, size: { xs: 12, sm: 6 } },
  { name: 'measurement_time', label: 'Time', type: 'time', required: true, size: { xs: 12, sm: 6 } },
  { name: 'systolic', label: 'Systolic (mmHg)', type: 'number', required: true, size: { xs: 12, sm: 4 }, min: 40, max: 300, step: 1 },
  { name: 'diastolic', label: 'Diastolic (mmHg)', type: 'number', required: true, size: { xs: 12, sm: 4 }, min: 20, max: 200, step: 1 },
  { name: 'pulse', label: 'Pulse (beats/min, optional)', type: 'number', size: { xs: 12, sm: 4 }, min: 20, max: 250, step: 1 },
  { name: 'notes', label: 'Notes', type: 'text', multiline: true, size: { xs: 12 } },
];

function MeasurementSection({ title, resource, api, fields, numericFields, displayRecord }) {
  const end = today();
  const initialFilters = { startDate: subtractDays(end, 29), endDate: end };
  const [filters, setFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);
  const [form, setForm] = useState(() => emptyMeasurement(fields));
  const [records, setRecords] = useState([]);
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
      const result = await api.list(queryFilters);
      setRecords(Array.isArray(result.measurements) ? result.measurements : []);
    } catch (requestError) {
      setError(requestError.response?.data?.error || `Unable to load ${resource} history. Check the API and database.`);
    } finally {
      setLoading(false);
    }
  }, [api, resource]);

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
    setForm(Object.fromEntries(fields.map(({ name }) => [
      name,
      record[name] === null || record[name] === undefined ? '' : String(record[name]),
    ])));
    setError('');
    setMessage('');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm(emptyMeasurement(fields));
    setMessage('');
  };

  const saveMeasurement = async (event) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const payload = { ...form };
      for (const field of numericFields) {
        payload[field] = form[field] === '' ? null : field === 'weight_kg' ? form[field] : Number(form[field]);
      }
      if (editingId) {
        await api.update(editingId, payload);
      } else {
        await api.create(payload);
      }
      setEditingId(null);
      setForm(emptyMeasurement(fields));
      setMessage(editingId ? `${title} record updated.` : `${title} measurement recorded.`);
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || `Unable to save ${resource} measurement. Check the API and database.`);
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
      await api.delete(deleteTarget.id);
      setDeleteTarget(null);
      if (editingId === deleteTarget.id) cancelEdit();
      setMessage(`${title} record deleted.`);
      await refresh(appliedFilters);
    } catch (requestError) {
      setError(requestError.response?.data?.error || `Unable to delete ${resource} measurement. Check the API and database.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={2}>
      <Paper component="form" onSubmit={saveMeasurement} sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">{editingId ? `Edit ${title.toLowerCase()} record` : `Record ${title.toLowerCase()}`}</Typography>
          <Grid container spacing={2}>
            {fields.map((field) => (
              <Grid key={field.name} size={field.size}>
                <TextField
                  fullWidth
                  name={field.name}
                  label={field.label}
                  type={field.type}
                  value={form[field.name]}
                  required={field.required}
                  onChange={changeForm}
                  multiline={field.multiline}
                  minRows={field.multiline ? 2 : undefined}
                  inputProps={{
                    ...(field.min !== undefined ? { min: field.min } : {}),
                    ...(field.max !== undefined ? { max: field.max } : {}),
                    ...(field.step !== undefined ? { step: field.step } : {}),
                    ...(field.name === 'notes' ? { maxLength: 2000 } : {}),
                  }}
                  slotProps={field.type === 'date' || field.type === 'time'
                    ? { inputLabel: { shrink: true } }
                    : undefined}
                />
              </Grid>
            ))}
          </Grid>
          <Stack direction="row" spacing={1}>
            <Button type="submit" variant="contained" disabled={busy}>
              {busy ? 'Saving…' : editingId ? 'Save changes' : 'Record measurement'}
            </Button>
            {editingId && <Button type="button" onClick={cancelEdit} disabled={busy}>Cancel edit</Button>}
          </Stack>
        </Stack>
      </Paper>

      <Paper sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={2}>
          <Typography variant="h6">{title} history</Typography>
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
          {error && <Alert severity="error">{error}</Alert>}
          {message && <Alert severity="success">{message}</Alert>}
          <Divider />
          <Typography color="text.secondary">Measurements in this date range: {records.length}</Typography>
          {loading && <Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={20} /><Typography>Loading {resource} history…</Typography></Stack>}
          {!loading && !records.length && !error && <Alert severity="info">No {resource} measurements match this date range.</Alert>}
          {!loading && records.map((record) => (
            <Card key={record.id} variant="outlined">
              <CardContent>
                <Stack spacing={0.75}>
                  <Typography variant="h6">{displayRecord(record)}</Typography>
                  <Typography color="text.secondary">{record.measurement_date} at {record.measurement_time}</Typography>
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
        <DialogTitle>Delete {resource} measurement?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This will delete this measurement recorded on {deleteTarget?.measurement_date}. Other records remain unchanged.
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

function WeightSection() {
  return (
    <MeasurementSection
      title="Weight"
      resource="weight"
      api={weightApi}
      fields={weightFields}
      numericFields={['weight_kg']}
      displayRecord={(record) => `Weight: ${record.weight_kg} kg`}
    />
  );
}

function BloodPressureSection() {
  return (
    <MeasurementSection
      title="Blood pressure"
      resource="blood pressure"
      api={bloodPressureApi}
      fields={bloodPressureFields}
      numericFields={['systolic', 'diastolic', 'pulse']}
      displayRecord={(record) => `Blood pressure: ${record.systolic}/${record.diastolic} mmHg${record.pulse === null ? '' : ` · Pulse ${record.pulse} beats/min`}`}
    />
  );
}

export default function HealthMeasurements() {
  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h4">Weight and blood pressure</Typography>
        <Typography color="text.secondary">
          Record multiple measurements per day. Values are shown as recorded and are not interpreted as a diagnosis or treatment recommendation.
        </Typography>
      </Box>
      <WeightSection />
      <BloodPressureSection />
    </Stack>
  );
}
