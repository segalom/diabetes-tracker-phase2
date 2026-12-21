-- Run against diabetes_tracker. Safe for a Phase 1.1 database containing daily_log.
CREATE TABLE IF NOT EXISTS daily_log (
 id BIGSERIAL PRIMARY KEY,
 entry_date DATE NOT NULL UNIQUE,
 breakfast_before NUMERIC(4,1), breakfast_after NUMERIC(4,1),
 lunch_before NUMERIC(4,1), lunch_after NUMERIC(4,1),
 dinner_before NUMERIC(4,1), dinner_after NUMERIC(4,1),
 bedtime NUMERIC(4,1), overnight NUMERIC(4,1),
 notes TEXT DEFAULT '', created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS meal_food (
 id BIGSERIAL PRIMARY KEY,
 daily_log_id BIGINT NOT NULL REFERENCES daily_log(id) ON DELETE CASCADE,
 meal_type VARCHAR(12) NOT NULL CHECK (meal_type IN ('breakfast','lunch','dinner')),
 food_name VARCHAR(150) NOT NULL,
 amount NUMERIC(10,2) NOT NULL CHECK (amount > 0),
 unit VARCHAR(20) NOT NULL,
 carbs_g NUMERIC(10,2) NOT NULL CHECK (carbs_g >= 0)
);
CREATE INDEX IF NOT EXISTS meal_food_daily_log_idx ON meal_food(daily_log_id);

CREATE TABLE IF NOT EXISTS insulin_record (
 id BIGSERIAL PRIMARY KEY,
 daily_log_id BIGINT NOT NULL REFERENCES daily_log(id) ON DELETE CASCADE,
 insulin_name VARCHAR(100) NOT NULL,
 insulin_category VARCHAR(20) NOT NULL CHECK (insulin_category IN ('basal','bolus','correction','other')),
 dose_units NUMERIC(6,2) NOT NULL CHECK (dose_units > 0 AND dose_units <= 1000),
 admin_date DATE NOT NULL,
 admin_time TIME NOT NULL,
 associated_meal VARCHAR(12) CHECK (associated_meal IS NULL OR associated_meal IN ('breakfast','lunch','dinner')),
 created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS insulin_record_daily_log_idx ON insulin_record(daily_log_id);
