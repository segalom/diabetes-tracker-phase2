function validDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

export function validateLifestyleId(value) {
  return typeof value === 'string'
    && /^\d{1,19}$/.test(value)
    && BigInt(value) > 0n
    && BigInt(value) <= 9223372036854775807n;
}

export function validateLifestyleFilters(query = {}) {
  const { startDate, endDate } = query;
  const hasStart = startDate !== undefined;
  const hasEnd = endDate !== undefined;
  if (hasStart !== hasEnd) {
    return { valid: false, error: 'Provide both startDate and endDate for date filtering.' };
  }
  if (hasStart && (!validDate(startDate) || !validDate(endDate) || startDate > endDate)) {
    return { valid: false, error: 'Provide a valid date range with startDate no later than endDate.' };
  }
  return { valid: true, startDate: hasStart ? startDate : null, endDate: hasEnd ? endDate : null };
}

export function validateLifestyleEntry(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Lifestyle entry details are required.' };
  }
  if (!validDate(body.entry_date)) {
    return { valid: false, error: 'Enter a valid lifestyle entry date.' };
  }

  const sleepText = body.sleep_hours === null || body.sleep_hours === undefined
    ? ''
    : String(body.sleep_hours);
  let sleepHours = null;
  if (sleepText !== '') {
    if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(sleepText) || Number(sleepText) > 24) {
      return { valid: false, error: 'Sleep must be between 0 and 24 hours, with at most 2 decimal places.' };
    }
    sleepHours = sleepText;
  }

  const stressLevel = body.stress_level === '' || body.stress_level === undefined
    ? null
    : body.stress_level;
  if (stressLevel !== null && (!Number.isInteger(stressLevel) || stressLevel < 1 || stressLevel > 5)) {
    return { valid: false, error: 'Stress level must be a whole-number self-assessment from 1 to 5.' };
  }

  const illnessNotes = body.illness_notes ?? '';
  const generalNotes = body.general_notes ?? '';
  if (typeof illnessNotes !== 'string' || illnessNotes.length > 5000) {
    return { valid: false, error: 'Illness notes must contain at most 5,000 characters.' };
  }
  if (typeof generalNotes !== 'string' || generalNotes.length > 5000) {
    return { valid: false, error: 'General notes must contain at most 5,000 characters.' };
  }
  if (sleepHours === null && stressLevel === null && !illnessNotes.trim() && !generalNotes.trim()) {
    return { valid: false, error: 'Enter sleep, stress, illness observations, or a general note.' };
  }

  return {
    valid: true,
    entry: {
      entry_date: body.entry_date,
      sleep_hours: sleepHours,
      stress_level: stressLevel,
      illness_notes: illnessNotes,
      general_notes: generalNotes,
    },
  };
}
