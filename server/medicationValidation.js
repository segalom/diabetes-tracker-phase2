import { validateAnalyticsRange } from './analyticsValidation.js';

export const medicationCategories = [
  'oral_diabetes',
  'injectable_non_insulin_diabetes',
  'blood_pressure',
  'cholesterol',
  'other',
];

const timestampWithZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/;
const dosagePattern = /^\d{1,8}(?:\.\d{1,4})?$/;

function validTimestamp(value) {
  if (typeof value !== 'string' || !timestampWithZone.test(value)) return false;
  const date = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)
    || Number.isNaN(Date.parse(`${date}T00:00:00Z`))
    || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
    return false;
  }
  const time = value.slice(11, 16);
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return false;
  return !Number.isNaN(Date.parse(value));
}

export function validateMedicationId(value) {
  return typeof value === 'string'
    && /^\d{1,19}$/.test(value)
    && BigInt(value) > 0n
    && BigInt(value) <= 9223372036854775807n;
}

export function validateMedication(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Medication details are required.' };
  }

  const medicationName = typeof body.medication_name === 'string'
    ? body.medication_name.trim()
    : '';
  const dosageUnit = typeof body.dosage_unit === 'string' ? body.dosage_unit.trim() : '';
  const administrationRoute = typeof body.administration_route === 'string'
    ? body.administration_route.trim()
    : '';
  const notes = body.notes ?? '';
  const dosageAmount = String(body.dosage_amount ?? '');
  const administrationDatetime = body.administration_datetime;

  if (!medicationName || medicationName.length > 150) {
    return { valid: false, error: 'Medication name is required and must be at most 150 characters.' };
  }
  if (!medicationCategories.includes(body.medication_category)) {
    return { valid: false, error: 'Select a valid medication category.' };
  }
  if (!dosagePattern.test(dosageAmount) || Number(dosageAmount) <= 0) {
    return { valid: false, error: 'Dosage must be positive and use at most 4 decimal places.' };
  }
  if (!dosageUnit || dosageUnit.length > 30) {
    return { valid: false, error: 'Dosage unit is required and must be at most 30 characters.' };
  }
  if (!validTimestamp(administrationDatetime)) {
    return { valid: false, error: 'Provide a valid administration date and time.' };
  }
  if (!administrationRoute || administrationRoute.length > 50) {
    return { valid: false, error: 'Administration route is required and must be at most 50 characters.' };
  }
  if (typeof notes !== 'string' || notes.length > 2000) {
    return { valid: false, error: 'Notes must contain at most 2,000 characters.' };
  }

  return {
    valid: true,
    medication: {
      medication_name: medicationName,
      medication_category: body.medication_category,
      dosage_amount: dosageAmount,
      dosage_unit: dosageUnit,
      administration_datetime: new Date(administrationDatetime).toISOString(),
      administration_route: administrationRoute,
      notes,
    },
  };
}

export function validateMedicationFilters(query = {}) {
  const { startAt, endBefore, medicationName } = query;
  const hasStart = startAt !== undefined;
  const hasEnd = endBefore !== undefined;

  if (hasStart !== hasEnd) {
    return { valid: false, error: 'Both startAt and endBefore are required for date filtering.' };
  }
  if (hasStart) {
    const validStart = validTimestamp(startAt);
    const validEnd = validTimestamp(endBefore);
    if (!validStart || !validEnd || Date.parse(startAt) >= Date.parse(endBefore)) {
      return { valid: false, error: 'Provide a valid, increasing administration date range.' };
    }
  }
  if (medicationName !== undefined
    && (typeof medicationName !== 'string' || medicationName.length > 150)) {
    return { valid: false, error: 'Medication name filter must be at most 150 characters.' };
  }

  return {
    valid: true,
    startAt: hasStart ? new Date(startAt).toISOString() : null,
    endBefore: hasEnd ? new Date(endBefore).toISOString() : null,
    medicationName: typeof medicationName === 'string' ? medicationName.trim() : '',
  };
}
