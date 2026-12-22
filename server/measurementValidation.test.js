import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBloodPressureMeasurement,
  validateMeasurementFilters,
  validateMeasurementId,
  validateWeightMeasurement,
} from './measurementValidation.js';

const date = '2026-12-22';

test('validates weight measurements to three decimal places and positive kilograms', () => {
  assert.equal(validateWeightMeasurement({
    measurement_date: date,
    measurement_time: '07:30',
    weight_kg: '72.125',
    notes: '',
  }).valid, true);
  for (const weight of ['0', '-1', '1000.001', '70.1234', 'not-a-number']) {
    assert.equal(validateWeightMeasurement({
      measurement_date: date,
      measurement_time: '07:30',
      weight_kg: weight,
    }).valid, false);
  }
});

test('validates blood pressure and permits an omitted optional pulse', () => {
  assert.equal(validateBloodPressureMeasurement({
    measurement_date: date,
    measurement_time: '08:00',
    systolic: 120,
    diastolic: 80,
    pulse: '',
  }).measurement.pulse, null);
  for (const record of [
    { systolic: 39, diastolic: 20, pulse: null },
    { systolic: 120, diastolic: 121, pulse: null },
    { systolic: 120, diastolic: 80, pulse: 251 },
    { systolic: 120.5, diastolic: 80, pulse: null },
  ]) {
    assert.equal(validateBloodPressureMeasurement({
      measurement_date: date,
      measurement_time: '08:00',
      ...record,
    }).valid, false);
  }
});

test('validates inclusive date filters and measurement IDs', () => {
  assert.deepEqual(validateMeasurementFilters({
    startDate: '2026-12-01',
    endDate: date,
  }), { valid: true, startDate: '2026-12-01', endDate: date });
  assert.equal(validateMeasurementFilters({ startDate: date }).valid, false);
  assert.equal(validateMeasurementFilters({ startDate: date, endDate: '2026-12-20' }).valid, false);
  assert.equal(validateMeasurementId('15'), true);
  assert.equal(validateMeasurementId('0'), false);
  assert.equal(validateMeasurementId('x'), false);
});
