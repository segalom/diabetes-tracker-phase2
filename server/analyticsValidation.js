function validDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function validateAnalyticsRange(query = {}) {
  const { startDate, endDate } = query;
  if (!validDate(startDate) || !validDate(endDate) || startDate > endDate) {
    return {
      valid: false,
      error: 'Valid startDate and endDate are required (YYYY-MM-DD), with startDate no later than endDate.',
    };
  }
  return { valid: true, startDate, endDate };
}
