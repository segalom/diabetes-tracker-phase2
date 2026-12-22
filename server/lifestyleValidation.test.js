import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLifestyleEntry,
  validateLifestyleFilters,
  validateLifestyleId,
} from './lifestyleValidation.js';

const date = '2026-12-22';

test('validates lifestyle details and allows sleep or stress to be unrecorded', () => {
  const result = validateLifestyleEntry({
    entry_date: date,
    sleep_hours: '7.25',
    stress_level: null,
    illness_notes: '',
    general_notes: '',
  });
  assert.equal(result.valid, true);
  assert.equal(result.entry.sleep_hours, '7.25');
  assert.equal(result.entry.stress_level, null);
});

test('accepts self-reported stress levels and zero sleep while rejecting invalid values', () => {
  for (let stress = 1; stress <= 5; stress += 1) {
    assert.equal(validateLifestyleEntry({
      entry_date: date,
      sleep_hours: '',
      stress_level: stress,
    }).valid, true);
  }
  assert.equal(validateLifestyleEntry({
    entry_date: date,
    sleep_hours: '0',
    stress_level: null,
  }).entry.sleep_hours, '0');
  for (const sleep of ['24.01', '-1', '7.123', 'abc']) {
    assert.equal(validateLifestyleEntry({
      entry_date: date,
      sleep_hours: sleep,
      stress_level: null,
    }).valid, false);
  }
  for (const stress of [0, 6, 2.5, '3']) {
    assert.equal(validateLifestyleEntry({
      entry_date: date,
      sleep_hours: '',
      stress_level: stress,
    }).valid, false);
  }
});

test('requires at least one entry field and enforces note limits', () => {
  assert.equal(validateLifestyleEntry({ entry_date: date }).valid, false);
  assert.equal(validateLifestyleEntry({
    entry_date: date,
    illness_notes: 'Symptoms or routine observations',
  }).valid, true);
  assert.equal(validateLifestyleEntry({
    entry_date: date,
    general_notes: 'x'.repeat(5001),
  }).valid, false);
});

test('validates lifestyle date filters and record IDs', () => {
  assert.deepEqual(validateLifestyleFilters({
    startDate: '2026-12-01',
    endDate: date,
  }), { valid: true, startDate: '2026-12-01', endDate: date });
  assert.equal(validateLifestyleFilters({ startDate: date }).valid, false);
  assert.equal(validateLifestyleFilters({ startDate: date, endDate: '2026-12-20' }).valid, false);
  assert.equal(validateLifestyleId('8'), true);
  assert.equal(validateLifestyleId('0'), false);
});
