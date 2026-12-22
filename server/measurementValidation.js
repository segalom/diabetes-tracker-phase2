function validDate(value) {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

function validTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function validId(value) {
  return typeof value === 'string'
    && /^\d{1,19}$/.test(value)
    && BigInt(value) > 0n
    && BigInt(value) <= 9223372036854775807n;
}

export function validateMeasurementId(value) {
  return validId(value);
}

export function validateMeasurementFilters(query = {}) {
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

export function validateWeightMeasurement(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Weight measurement details are required.' };
  }
  if (!validDate(body.measurement_date) || !validTime(body.measurement_time)) {
    return { valid: false, error: 'Enter a valid measurement date and time.' };
  }
  const weight = String(body.weight_kg ?? '');
  if (!/^\d{1,4}(?:\.\d{1,3})?$/.test(weight) || Number(weight) <= 0 || Number(weight) > 1000) {
    return { valid: false, error: 'Weight must be greater than 0 and no more than 1,000 kg (maximum 3 decimal places).' };
  }
  const notes = body.notes ?? '';
  if (typeof notes !== 'string' || notes.length > 2000) {
    return { valid: false, error: 'Notes must contain at most 2,000 characters.' };
  }
  return {
    valid: true,
    measurement: {
      measurement_date: body.measurement_date,
      measurement_time: body.measurement_time,
      weight_kg: weight,
      notes,
    },
  };
}

export function validateBloodPressureMeasurement(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Blood pressure measurement details are required.' };
  }
  if (!validDate(body.measurement_date) || !validTime(body.measurement_time)) {
    return { valid: false, error: 'Enter a valid measurement date and time.' };
  }
  const { systolic, diastolic } = body;
  const pulseValue = body.pulse === '' || body.pulse === undefined ? null : body.pulse;
  if (!Number.isInteger(systolic) || systolic < 40 || systolic > 300) {
    return { valid: false, error: 'Systolic pressure must be a whole number from 40 to 300 mmHg.' };
  }
  if (!Number.isInteger(diastolic) || diastolic < 20 || diastolic > 200 || systolic <= diastolic) {
    return { valid: false, error: 'Diastolic pressure must be 20–200 mmHg and lower than systolic pressure.' };
  }
  if (pulseValue !== null && (!Number.isInteger(pulseValue) || pulseValue < 20 || pulseValue > 250)) {
    return { valid: false, error: 'Pulse must be a whole number from 20 to 250 beats per minute, or left blank.' };
  }
  const notes = body.notes ?? '';
  if (typeof notes !== 'string' || notes.length > 2000) {
    return { valid: false, error: 'Notes must contain at most 2,000 characters.' };
  }
  return {
    valid: true,
    measurement: {
      measurement_date: body.measurement_date,
      measurement_time: body.measurement_time,
      systolic,
      diastolic,
      pulse: pulseValue,
      notes,
    },
  };
}
