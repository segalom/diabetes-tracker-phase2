import axios from 'axios';

export async function listLifestyleEntries({ startDate, endDate }) {
  const { data } = await axios.get('/api/lifestyle', {
    params: { startDate, endDate },
  });
  return data;
}

export async function createLifestyleEntry(entry) {
  const { data } = await axios.post('/api/lifestyle', entry);
  return data.entry;
}

export async function updateLifestyleEntry(id, entry) {
  const { data } = await axios.put(`/api/lifestyle/${id}`, entry);
  return data.entry;
}

export async function deleteLifestyleEntry(id) {
  await axios.delete(`/api/lifestyle/${id}`);
}
