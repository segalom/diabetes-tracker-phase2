import axios from 'axios';

function createMeasurementApi(path) {
  return {
    async list({ startDate, endDate }) {
      const { data } = await axios.get(path, { params: { startDate, endDate } });
      return data;
    },
    async create(measurement) {
      const { data } = await axios.post(path, measurement);
      return data.measurement;
    },
    async update(id, measurement) {
      const { data } = await axios.put(`${path}/${id}`, measurement);
      return data.measurement;
    },
    async delete(id) {
      await axios.delete(`${path}/${id}`);
    },
  };
}

export const weightApi = createMeasurementApi('/api/weights');
export const bloodPressureApi = createMeasurementApi('/api/blood-pressure');
