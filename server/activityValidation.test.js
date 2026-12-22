import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActivitySummary,
  validateActivity,
  validateActivityFilters,
  validateActivityId,
} from './activityValidation.js';

const validActivity = {
  entry_date: '2026-12-22',
  activity_type: 'walking',
  start_time: '08:15',
  duration_minutes: 30,
  intensity: 'moderate',
  notes: '',
};

test('validates activity records and accepts boundary durations', () => {
  assert.equal(validateActivity(validActivity).valid, true);
  assert.equal(validateActivity({ ...validActivity, duration_minutes: 1 }).valid, true);
  assert.equal(validateActivity({ ...validActivity, duration_minutes: 1440 }).valid, true);
});

test('rejects invalid date, time, duration, type, intensity, and notes', () => {
  const invalidRecords = [
    { ...validActivity, entry_date: '2026-02-30' },
    { ...validActivity, start_time: '25:00' },
    { ...validActivity, duration_minutes: 0 },
    { ...validActivity, duration_minutes: 1.5 },
    { ...validActivity, duration_minutes: 1441 },
    { ...validActivity, activity_type: 'weightlifting' },
    { ...validActivity, intensity: 'extreme' },
    { ...validActivity, notes: 'x'.repeat(2001) },
  ];
  for (const record of invalidRecords) {
    assert.equal(validateActivity(record).valid, false);
  }
});

test('validates optional inclusive date filters and record IDs', () => {
  assert.deepEqual(validateActivityFilters({
    startDate: '2026-12-01',
    endDate: '2026-12-22',
  }), { valid: true, startDate: '2026-12-01', endDate: '2026-12-22' });
  assert.equal(validateActivityFilters({ startDate: '2026-12-01' }).valid, false);
  assert.equal(validateActivityFilters({ startDate: '2026-12-23', endDate: '2026-12-22' }).valid, false);
  assert.equal(validateActivityId('12'), true);
  assert.equal(validateActivityId('0'), false);
  assert.equal(validateActivityId('abc'), false);
});

test('calculates recorded daily and Monday-start weekly minutes without empty-day zeros', () => {
  const summary = buildActivitySummary([
    { entry_date: '2026-12-21', duration_minutes: 30 },
    { entry_date: '2026-12-21', duration_minutes: 20 },
    { entry_date: '2026-12-22', duration_minutes: 40 },
  ]);
  assert.equal(summary.totalMinutes, 90);
  assert.equal(summary.sessionCount, 3);
  assert.equal(summary.averageSessionMinutes, 30);
  assert.deepEqual(summary.dailyMinutes, [
    { entryDate: '2026-12-21', totalMinutes: 50, sessionCount: 2 },
    { entryDate: '2026-12-22', totalMinutes: 40, sessionCount: 1 },
  ]);
  assert.deepEqual(summary.weeklyMinutes, [
    { weekStart: '2026-12-21', totalMinutes: 90, sessionCount: 3 },
  ]);
  assert.equal(buildActivitySummary([]).totalMinutes, null);
});
