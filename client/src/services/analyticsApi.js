import axios from 'axios';

export async function fetchAnalytics(startDate, endDate) {
  const { data } = await axios.get('/api/analytics', {
    params: { startDate, endDate },
  });
  return data;
}
