import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAnalytics } from './analyticsHelpers.js';

const synthetic = {
  dailyLogs: [
    { entry_date: '2026-03-02', breakfast_before: '5.0', breakfast_after: '7.0', lunch_before: null, lunch_after: '8.0', dinner_before: '6.0', dinner_after: null, bedtime: '6.5', overnight: null },
    { entry_date: '2026-03-03', breakfast_before: null, breakfast_after: null, lunch_before: '5.5', lunch_after: '7.5', dinner_before: null, dinner_after: null, bedtime: null, overnight: '4.8' },
    { entry_date: '2026-03-04', breakfast_before: null, breakfast_after: null, lunch_before: null, lunch_after: null, dinner_before: null, dinner_after: null, bedtime: null, overnight: null },
  ],
  meals: [
    { entry_date: '2026-03-02', meal_type: 'breakfast', carbs_g: 30, food_count: 2 },
    { entry_date: '2026-03-02', meal_type: 'lunch', carbs_g: 45, food_count: 1 },
    { entry_date: '2026-03-03', meal_type: 'lunch', carbs_g: 0, food_count: 1 },
  ],
  insulin: [
    { admin_date: '2026-03-02', admin_time: '07:30:00', insulin_name: 'Example A', insulin_category: 'bolus', dose_units: 2, associated_meal: 'breakfast' },
    { admin_date: '2026-03-02', admin_time: '12:00:00', insulin_name: 'Example A', insulin_category: 'bolus', dose_units: 1.5, associated_meal: 'lunch' },
    { admin_date: '2026-03-03', admin_time: '21:00:00', insulin_name: 'Example B', insulin_category: 'basal', dose_units: 4, associated_meal: null },
  ],
};

test('excludes missing glucose values and calculates correct summary statistics', () => {
  const { summary } = buildAnalytics(synthetic);
  assert.equal(summary.glucoseMeasurements, 8);
  assert.equal(summary.averageGlucose, 6.2875);
  assert.equal(summary.lowestGlucose, 4.8);
  assert.equal(summary.highestGlucose, 8);
});

test('distinguishes no meal records from recorded zero carbohydrates', () => {
  const { carbRows, summary } = buildAnalytics(synthetic);
  assert.equal(carbRows[0].total, 75);
  assert.equal(carbRows[1].total, 0);
  assert.equal(carbRows[2].total, null);
  assert.equal(carbRows[2].hasMealRecords, false);
  assert.equal(summary.averageCarbs, 37.5);
});

test('counts and sums insulin events once without multiplying meal aggregates', () => {
  const { summary, insulinDaily } = buildAnalytics(synthetic);
  assert.equal(summary.totalInsulin, 7.5);
  assert.equal(summary.insulinAdministrations, 3);
  assert.equal(insulinDaily.find((row) => row.date === '2026-03-02').count, 2);
});

test('filters meal observations and insulin data consistently', () => {
  const filtered = buildAnalytics(synthetic, {
    meal: 'lunch',
    insulinCategory: 'bolus',
    insulinName: 'Example A',
  });
  assert.deepEqual(filtered.mealGlucose.map((item) => item.meal), ['lunch', 'lunch']);
  assert.equal(filtered.summary.totalInsulin, 3.5);
  assert.equal(filtered.summary.insulinAdministrations, 2);
  assert.equal(filtered.summary.averageCarbs, 22.5);
});

test('groups weekly averages by Monday and reports reading counts', () => {
  const { weekly } = buildAnalytics(synthetic);
  assert.equal(weekly.length, 1);
  assert.equal(weekly[0].week, '2026-03-02');
  assert.equal(weekly[0].breakfast_before, 5);
  assert.equal(weekly[0].breakfast_before_count, 1);
});

test('calculates user-threshold distribution only when both thresholds are configured', () => {
  assert.equal(buildAnalytics(synthetic).distribution, null);
  const { distribution } = buildAnalytics(synthetic, {}, { low: '5', high: '7' });
  assert.deepEqual(distribution, { count: 8, below: 1, within: 5, above: 2 });
});

test('reading filters exclude unrelated measurements and empty data stays empty', () => {
  const filtered = buildAnalytics(synthetic, { reading: 'before' });
  assert.equal(filtered.summary.glucoseMeasurements, 3);
  assert.equal(filtered.summary.averageGlucose, 5.5);
  const empty = buildAnalytics({});
  assert.equal(empty.summary.averageGlucose, null);
  assert.equal(empty.summary.totalInsulin, null);
  assert.equal(empty.summary.daysWithData, 0);
});

test('preserves empty glucose dates in the coordinated history chart', () => {
  const { glucoseInsulin } = buildAnalytics(synthetic);
  assert.deepEqual(glucoseInsulin.find((row) => row.date === '2026-03-04'), {
    date: '2026-03-04',
    breakfast_before: null,
    breakfast_after: null,
    lunch_before: null,
    lunch_after: null,
    dinner_before: null,
    dinner_after: null,
    bedtime: null,
    overnight: null,
  });
});
