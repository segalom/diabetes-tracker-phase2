# Diabetes Tracker: Phase 2 meal tracking

Full-stack local development project. This phase includes Phase 1.1 glucose capture plus multiple foods per breakfast, lunch and dinner, amount/unit selectors, carbohydrate gram inputs, per-meal totals, daily totals and persisted PostgreSQL storage.

## Installation
1. Ensure Node.js 20.19+ (or 22.12+) and PostgreSQL are installed.
2. Extract the ZIP in a folder and open it in VS Code.
3. Create the `diabetes_tracker` database in PostgreSQL if you have not already.
4. In pgAdmin, connect to `diabetes_tracker` and execute `server/sql/schema.sql`. **If you used Phase 1.1, run the same script against your existing database: it adds the meal_food table without deleting existing daily_log rows.** Back up your data before changing the database.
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

## API
- `GET /api/health`
- `GET /api/logs` summary with daily carbohydrate totals
- `GET /api/logs/YYYY-MM-DD` glucose+foods for a date
- `POST /api/logs` upsert complete daily record. Saves all foods in a single transaction, replacing that date's prior foods.

## Important limitations
- Carb values must be entered manually and verified against trusted nutritional labels or dietitian advice. These are *total carbohydrate grams for the recorded portion*. The demo data above is illustrative, not nutritional guidance.
- The UI is for personal record-keeping, not medical diagnosis or insulin dosing.
- **Do not expose this app or database to the internet**. Authentication, authorisation, transport security and health-data privacy controls are not yet implemented. Use non-sensitive test data during development.
- No insulin, reports, food lookup or charts in this phase; those are later milestones.
- Because each date is modelled as a complete log, saving a date replaces its food list with exactly the foods shown in the form.
