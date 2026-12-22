import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateMedication,
  validateMedicationFilters,
  validateMedicationId,
} from './medicationValidation.js';

const validMedication = {
  medication_name: 'Example tablet',
  medication_category: 'oral_diabetes',
  dosage_amount: '500',
  dosage_unit: 'mg',
  administration_datetime: '2026-12-22T08:30:00+02:00',
  administration_route: 'oral',
  notes: '',
};

test('validates medication entries and normalizes timestamps to UTC', () => {
  const result = validateMedication(validMedication);
  assert.equal(result.valid, true);
  assert.equal(result.medication.medication_name, 'Example tablet');
  assert.equal(result.medication.administration_datetime, '2026-12-22T06:30:00.000Z');
  assert.equal(result.medication.dosage_amount, '500');
  assert.equal(result.medication.dosage_unit, 'mg');
});

test('rejects invalid categories, non-positive doses, excess precision, and missing units', () => {
  const invalidRecords = [
    { ...validMedication, medication_category: 'insulin' },
    { ...validMedication, dosage_amount: '0' },
    { ...validMedication, dosage_amount: '1.00001' },
    { ...validMedication, dosage_unit: '  ' },
    { ...validMedication, administration_datetime: 'not-a-date' },
    { ...validMedication, administration_datetime: '2026-02-31T08:30:00Z' },
    { ...validMedication, administration_datetime: '2026-12-22T25:30:00Z' },
    { ...validMedication, administration_route: '' },
  ];
  for (const record of invalidRecords) {
    assert.equal(validateMedication(record).valid, false);
  }
});

test('validates optional medication name and local-date-derived UTC range filters', () => {
  assert.deepEqual(validateMedicationFilters({
    startAt: '2026-12-01T08:00:00.000Z',
    endBefore: '2027-01-01T08:00:00.000Z',
    medicationName: 'tablet',
  }), {
    valid: true,
    startAt: '2026-12-01T08:00:00.000Z',
    endBefore: '2027-01-01T08:00:00.000Z',
    medicationName: 'tablet',
  });
  assert.equal(validateMedicationFilters({ startAt: '2026-12-01T00:00:00Z' }).valid, false);
  assert.equal(validateMedicationFilters({
    startAt: '2026-12-02T00:00:00Z',
    endBefore: '2026-12-01T00:00:00Z',
  }).valid, false);
});

test('accepts only positive decimal database IDs', () => {
  assert.equal(validateMedicationId('4'), true);
  assert.equal(validateMedicationId('0'), false);
  assert.equal(validateMedicationId('4abc'), false);
  assert.equal(validateMedicationId(['4']), false);
});
