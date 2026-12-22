const activityTypes = ['walking', 'running', 'cycling', 'swimming', 'gym', 'gardening', 'other'];
const intensities = ['light', 'moderate', 'vigorous'];

function validDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

function weekStart(date) {
  const [year, month, day] = date.split('-').map(Number);
  const monday = new Date(Date.UTC(year, month - 1, day));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

export function validateActivityId(value) {
  return typeof value === 'string'
    && /^\d{1,19}$/.test(value)
    && BigInt(value) > 0n
    && BigInt(value) <= 9223372036854775807n;
}

export function validateActivity(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Activity details are required.' };
  }
  if (!validDate(body.entry_date)) {
    return { valid: false, error: 'Enter a valid activity date.' };
  }
  if (!activityTypes.includes(body.activity_type)) {
    return { valid: false, error: 'Select a valid activity type.' };
  }
  if (typeof body.start_time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.start_time)) {
    return { valid: false, error: 'Enter a valid activity start time.' };
  }
  if (!Number.isInteger(body.duration_minutes) || body.duration_minutes < 1 || body.duration_minutes > 1440) {
    return { valid: false, error: 'Duration must be a whole number from 1 to 1,440 minutes.' };
  }
  if (!intensities.includes(body.intensity)) {
    return { valid: false, error: 'Select a valid activity intensity.' };
  }
  const notes = body.notes ?? '';
  if (typeof notes !== 'string' || notes.length > 2000) {
    return { valid: false, error: 'Notes must contain at most 2,000 characters.' };
  }
  return {
    valid: true,
    activity: {
      entry_date: body.entry_date,
      activity_type: body.activity_type,
      start_time: body.start_time,
      duration_minutes: body.duration_minutes,
      intensity: body.intensity,
      notes,
    },
  };
}

export function validateActivityFilters(query = {}) {
  const { startDate, endDate } = query;
  const hasStart = startDate !== undefined;
  const hasEnd = endDate !== undefined;
  if (hasStart !== hasEnd) {
    return { valid: false, error: 'Provide both startDate and endDate for date filtering.' };
  }
  if (hasStart && (!validDate(startDate) || !validDate(endDate) || startDate > endDate)) {
    return { valid: false, error: 'Provide a valid activity date range with startDate no later than endDate.' };
  }
  return { valid: true, startDate: hasStart ? startDate : null, endDate: hasEnd ? endDate : null };
}

export function buildActivitySummary(records) {
  const daily = new Map();
  const weekly = new Map();
  let totalMinutes = 0;
  for (const record of records) {
    const minutes = Number(record.duration_minutes);
    totalMinutes += minutes;
    const day = daily.get(record.entry_date) ?? { entryDate: record.entry_date, totalMinutes: 0, sessionCount: 0 };
    day.totalMinutes += minutes;
    day.sessionCount += 1;
    daily.set(record.entry_date, day);

    const start = weekStart(record.entry_date);
    const week = weekly.get(start) ?? { weekStart: start, totalMinutes: 0, sessionCount: 0 };
    week.totalMinutes += minutes;
    week.sessionCount += 1;
    weekly.set(start, week);
  }
  return {
    totalMinutes: records.length ? totalMinutes : null,
    sessionCount: records.length,
    averageSessionMinutes: records.length ? totalMinutes / records.length : null,
    dailyMinutes: [...daily.values()].sort((a, b) => a.entryDate.localeCompare(b.entryDate)),
    weeklyMinutes: [...weekly.values()].sort((a, b) => a.weekStart.localeCompare(b.weekStart)),
  };
}
