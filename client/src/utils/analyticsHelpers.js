export const glucoseSeries = [
  { key: 'breakfast_before', label: 'Before breakfast', meal: 'breakfast', kind: 'before', color: '#176b78' },
  { key: 'breakfast_after', label: 'After breakfast', meal: 'breakfast', kind: 'after', color: '#4ca6a8' },
  { key: 'lunch_before', label: 'Before lunch', meal: 'lunch', kind: 'before', color: '#7c4dff' },
  { key: 'lunch_after', label: 'After lunch', meal: 'lunch', kind: 'after', color: '#b39ddb' },
  { key: 'dinner_before', label: 'Before dinner', meal: 'dinner', kind: 'before', color: '#ef6c00' },
  { key: 'dinner_after', label: 'After dinner', meal: 'dinner', kind: 'after', color: '#ffb74d' },
  { key: 'bedtime', label: 'Bedtime', kind: 'bedtime', color: '#2e7d32' },
  { key: 'overnight', label: 'Overnight', kind: 'overnight', color: '#81c784' },
];

export const meals = ['breakfast', 'lunch', 'dinner'];
export const insulinCategories = ['basal', 'bolus', 'correction', 'other'];

const numberOrNull = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const average = (values) => values.length
  ? values.reduce((sum, value) => sum + value, 0) / values.length
  : null;

const weekStart = (date) => {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day));
  const daysSinceMonday = (result.getUTCDay() + 6) % 7;
  result.setUTCDate(result.getUTCDate() - daysSinceMonday);
  return result.toISOString().slice(0, 10);
};

const selectedSeries = ({ meal = 'all', reading = 'all' } = {}) => glucoseSeries.filter((series) => {
  if (meal !== 'all' && series.meal && series.meal !== meal) return false;
  if (reading === 'before' || reading === 'after') return series.kind === reading;
  if (reading === 'bedtime' || reading === 'overnight') return series.kind === reading;
  return true;
});

export function buildAnalytics(payload = {}, filters = {}, thresholds = {}) {
  payload ??= {};
  const dailyLogs = Array.isArray(payload.dailyLogs) ? payload.dailyLogs : [];
  const mealRows = Array.isArray(payload.meals) ? payload.meals : [];
  const insulinRows = Array.isArray(payload.insulin) ? payload.insulin : [];
  const series = selectedSeries(filters);
  const visibleKeys = new Set(series.map(({ key }) => key));
  const selectedMeals = filters.meal && filters.meal !== 'all' ? [filters.meal] : meals;
  const selectedInsulin = insulinRows.filter((item) =>
    (!filters.insulinCategory || filters.insulinCategory === 'all' || item.insulin_category === filters.insulinCategory)
    && (!filters.insulinName || filters.insulinName === 'all' || item.insulin_name === filters.insulinName));
  const mealsByDate = new Map();
  for (const item of mealRows) {
    if (!selectedMeals.includes(item.meal_type)) continue;
    const key = `${item.entry_date}:${item.meal_type}`;
    mealsByDate.set(key, {
      date: item.entry_date,
      meal: item.meal_type,
      carbs: numberOrNull(item.carbs_g),
      foodCount: numberOrNull(item.food_count) ?? 0,
    });
  }

  const glucoseRows = dailyLogs.map((day) => {
    const readings = {};
    for (const { key } of series) readings[key] = numberOrNull(day[key]);
    return { date: day.entry_date, ...readings };
  });
  const glucoseValues = dailyLogs.flatMap((day) =>
    series.map(({ key }) => numberOrNull(day[key])).filter((value) => value !== null));
  const mealDates = [...new Set([...mealsByDate.values()].map(({ date }) => date))];
  const insulinDates = [...new Set(selectedInsulin.map(({ admin_date }) => admin_date))];
  const glucoseDates = dailyLogs
    .filter((day) => series.some(({ key }) => numberOrNull(day[key]) !== null))
    .map(({ entry_date }) => entry_date);
  const daysWithData = new Set([...mealDates, ...insulinDates, ...glucoseDates]).size;

  const carbRows = dailyLogs.map(({ entry_date }) => {
    const byMeal = Object.fromEntries(meals.map((meal) => {
      const entry = mealsByDate.get(`${entry_date}:${meal}`);
      return [meal, selectedMeals.includes(meal) && entry ? entry.carbs : null];
    }));
    const recordedMeals = selectedMeals
      .map((meal) => mealsByDate.get(`${entry_date}:${meal}`))
      .filter(Boolean);
    return {
      date: entry_date,
      breakfast: byMeal.breakfast,
      lunch: byMeal.lunch,
      dinner: byMeal.dinner,
      total: recordedMeals.length
        ? recordedMeals.reduce((sum, item) => sum + (item.carbs ?? 0), 0)
        : null,
      hasMealRecords: recordedMeals.length > 0,
      selectedMeals,
    };
  });

  const canCompareAfterMeal = !filters.reading || filters.reading === 'all' || filters.reading === 'after';
  const mealGlucose = canCompareAfterMeal ? selectedMeals.flatMap((meal) => {
    const reading = `${meal}_after`;
    const before = `${meal}_before`;
    return [...mealsByDate.values()]
      .filter((entry) => entry.meal === meal)
      .map((entry) => {
        const day = dailyLogs.find((row) => row.entry_date === entry.date);
        const afterGlucose = day ? numberOrNull(day[reading]) : null;
        if (entry.carbs === null || afterGlucose === null) return null;
        const associatedInsulin = selectedInsulin.filter((dose) =>
          dose.admin_date === entry.date && dose.associated_meal === meal);
        return {
          date: entry.date,
          meal,
          carbs: entry.carbs,
          glucose: afterGlucose,
          beforeGlucose: day ? numberOrNull(day[before]) : null,
          insulinUnits: associatedInsulin.length
            ? associatedInsulin.reduce((sum, dose) => sum + (numberOrNull(dose.dose_units) ?? 0), 0)
            : null,
          insulinCount: associatedInsulin.length,
        };
      })
      .filter(Boolean);
  }) : [];

  const mealGlucoseAverages = meals.map((meal) => {
    const beforeValues = visibleKeys.has(`${meal}_before`)
      ? dailyLogs.map((row) => numberOrNull(row[`${meal}_before`])).filter((value) => value !== null)
      : [];
    const afterValues = visibleKeys.has(`${meal}_after`)
      ? dailyLogs.map((row) => numberOrNull(row[`${meal}_after`])).filter((value) => value !== null)
      : [];
    return {
      meal,
      beforeAverage: beforeValues.length ? average(beforeValues) : null,
      beforeCount: beforeValues.length,
      afterAverage: afterValues.length ? average(afterValues) : null,
      afterCount: afterValues.length,
    };
  }).filter(({ meal }) => selectedMeals.includes(meal));

  const insulinDailyMap = new Map();
  for (const item of selectedInsulin) {
    const date = item.admin_date;
    const category = item.insulin_category;
    const current = insulinDailyMap.get(date) ?? { date, count: 0, total: 0, ...Object.fromEntries(insulinCategories.map((key) => [key, 0])) };
    const dose = numberOrNull(item.dose_units) ?? 0;
    current[category] += dose;
    current.total += dose;
    current.count += 1;
    insulinDailyMap.set(date, current);
  }
  const insulinDaily = [...insulinDailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));
  const glucoseInsulin = glucoseRows;
  const insulinEvents = selectedInsulin.map((item) => ({
    ...item,
    timestamp: `${item.admin_date}T${item.admin_time}`,
    dose: numberOrNull(item.dose_units),
  }));

  const weeklyMap = new Map();
  for (const day of dailyLogs) {
    const week = weekStart(day.entry_date);
    const current = weeklyMap.get(week) ?? { week, values: Object.fromEntries(series.map(({ key }) => [key, []])) };
    for (const { key } of series) {
      const value = numberOrNull(day[key]);
      if (value !== null) current.values[key].push(value);
    }
    weeklyMap.set(week, current);
  }
  const weekly = [...weeklyMap.values()].sort((a, b) => a.week.localeCompare(b.week)).map((item) => {
    const result = { week: item.week };
    for (const { key } of series) {
      result[key] = average(item.values[key]);
      result[`${key}_count`] = item.values[key].length;
    }
    return result;
  });

  const low = numberOrNull(thresholds.low);
  const high = numberOrNull(thresholds.high);
  const distribution = low !== null && high !== null && low < high && glucoseValues.length
    ? {
      count: glucoseValues.length,
      below: glucoseValues.filter((value) => value < low).length,
      within: glucoseValues.filter((value) => value >= low && value <= high).length,
      above: glucoseValues.filter((value) => value > high).length,
    }
    : null;
  const carbDailyTotals = carbRows.filter((row) => row.total !== null).map((row) => row.total);
  const insulinTotal = selectedInsulin.reduce((sum, item) => sum + (numberOrNull(item.dose_units) ?? 0), 0);

  return {
    series,
    glucoseRows,
    carbRows,
    mealGlucose,
    mealGlucoseAverages,
    insulinDaily,
    insulinEvents,
    glucoseInsulin,
    weekly,
    distribution,
    insulinNames: [...new Set(insulinRows.map(({ insulin_name }) => insulin_name))].sort(),
    summary: {
      averageGlucose: average(glucoseValues),
      lowestGlucose: glucoseValues.length ? Math.min(...glucoseValues) : null,
      highestGlucose: glucoseValues.length ? Math.max(...glucoseValues) : null,
      averageCarbs: average(carbDailyTotals),
      totalInsulin: selectedInsulin.length ? insulinTotal : null,
      daysWithData,
      glucoseMeasurements: glucoseValues.length,
      insulinAdministrations: selectedInsulin.length,
    },
  };
}
