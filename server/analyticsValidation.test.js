import test from 'node:test';
import assert from 'node:assert/strict';
import { validateAnalyticsRange } from './analyticsValidation.js';

test('accepts inclusive valid analytics date ranges', () => {
  assert.deepEqual(validateAnalyticsRange({
    startDate: '2024-02-29',
    endDate: '2024-03-01',
  }), {
    valid: true,
    startDate: '2024-02-29',
    endDate: '2024-03-01',
  });
});

test('rejects missing, invalid, and reversed ranges for the API', () => {
  for (const range of [
    {},
    { startDate: '2026-02-30', endDate: '2026-03-01' },
    { startDate: '2026-03-02', endDate: '2026-03-01' },
    { startDate: ['2026-03-01'], endDate: '2026-03-02' },
  ]) {
    assert.equal(validateAnalyticsRange(range).valid, false);
  }
});
