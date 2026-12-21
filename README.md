# Diabetes Tracker: Phase 4 diabetes analytics

Full-stack local development project. The app records daily glucose readings, meal foods and carbohydrates, and multiple insulin administrations. Phase 4 adds a descriptive analytics dashboard over stored records.

## Installation
1. Ensure Node.js 20.19+ (or 22.12+) and PostgreSQL are installed.
2. Extract the ZIP in a folder and open it in VS Code.
3. Create the `diabetes_tracker` database in PostgreSQL if you have not already.
4. In pgAdmin, connect to `diabetes_tracker` and execute `server/sql/schema.sql`. For an existing Phase 2 database, review and execute `server/sql/migration_phase3_insulin.sql` once instead. Both scripts use `IF NOT EXISTS` and do not recreate or delete existing glucose or meal tables or rows.
5. Copy `server/.env.example` to `server/.env`, edit connection details and password.
6. In the VS Code terminal at the project root, run:

   npm install
   npm run install:all
   npm run dev

7. Browser: http://127.0.0.1:5173. API health: http://127.0.0.1:5000/api/health.

Alternatively start `server` and `client` separately with `npm install` then `npm run dev` in each.

## How to test
1. Select a date, enter one or two glucose readings.
2. Click Add food in Breakfast and add `Oats`, `50`, `g`, `30` carbs (illustrative test values only).
3. Add a second food, plus a lunch food and dinner food. Note each meal's total and the daily total.
4. Save. On dashboard, verify daily total carbs and glucose values.
5. Return to Entry, select the same date and confirm both food entries and glucose values load.
6. Change a food amount/carbs and save. It should update rather than duplicate that day's entries.
7. Check PostgreSQL: `SELECT * FROM meal_food;` and `SELECT * FROM daily_log;`.
8. Remove a food and save, confirming it is removed from the database.
9. Run `npm test --prefix client` and `npm test --prefix server` to exercise analytics calculations and API date-range validation using synthetic fixtures (no test rows are written to PostgreSQL).

## Analytics dashboard
- Choose a 7, 14, 30 or 90 day reporting period, or a custom date range.
- Filter charts by meal, glucose reading category, insulin category and insulin name.
- Review glucose trends, meal averages, carbohydrate comparisons and daily totals, insulin trends, weekly averages and user-threshold glucose distribution.
- The scatter chart is an observational comparison only. Historical graphics must not be used to calculate or adjust insulin doses.
- Glucose values are recorded by date without time-of-day; insulin events use their recorded administration date and time. The dashboard does not invent glucose timestamps or default clinical thresholds.

The analytics API is `GET /api/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`. It reads existing tables only; Phase 4 requires no database migration.

## API
- `GET /api/health`
- `GET /api/logs` summary with daily carbohydrate totals
- `GET /api/logs/YYYY-MM-DD` glucose+foods for a date
- `POST /api/logs` upsert complete daily record. Saves all foods in a single transaction, replacing that date's prior foods.
- `GET /api/analytics?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD` read-only analytics source data.

## Important limitations
- Carb values must be entered manually and verified against trusted nutritional labels or dietitian advice. These are *total carbohydrate grams for the recorded portion*. The demo data above is illustrative, not nutritional guidance.
- The UI is for personal record-keeping, not medical diagnosis or insulin dosing.
- **Do not expose this app or database to the internet**. Authentication, authorisation, transport security and health-data privacy controls are not yet implemented. Use non-sensitive test data during development.
- No food lookup, continuous glucose monitoring, estimated HbA1c, clinical predictions or dosing recommendations.
- Because each date is modelled as a complete log, saving a date replaces its food list with exactly the foods shown in the form.
