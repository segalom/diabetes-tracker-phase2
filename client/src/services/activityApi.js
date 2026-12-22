import axios from 'axios';

export async function listActivities({ startDate, endDate }) {
  const { data } = await axios.get('/api/activities', {
    params: { startDate, endDate },
  });
  return data;
}

export async function createActivity(activity) {
  const { data } = await axios.post('/api/activities', activity);
  return data.record;
}

export async function updateActivity(id, activity) {
  const { data } = await axios.put(`/api/activities/${id}`, activity);
  return data.record;
}

export async function deleteActivity(id) {
  await axios.delete(`/api/activities/${id}`);
}
