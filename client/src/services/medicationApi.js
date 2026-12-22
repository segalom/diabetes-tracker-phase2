import axios from 'axios';

function localDateStart(date) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day).toISOString();
}

function localDateEndExclusive(date) {
  const [year, month, day] = date.split('-').map(Number);
  const end = new Date(year, month - 1, day);
  end.setDate(end.getDate() + 1);
  return end.toISOString();
}

export async function listMedications({ startDate, endDate, medicationName }) {
  const params = {
    startAt: localDateStart(startDate),
    endBefore: localDateEndExclusive(endDate),
  };
  if (medicationName.trim()) params.medicationName = medicationName.trim();
  const { data } = await axios.get('/api/medications', { params });
  return data;
}

export async function createMedication(record) {
  const { data } = await axios.post('/api/medications', record);
  return data.record;
}

export async function updateMedication(id, record) {
  const { data } = await axios.put(`/api/medications/${id}`, record);
  return data.record;
}

export async function deleteMedication(id) {
  await axios.delete(`/api/medications/${id}`);
}
