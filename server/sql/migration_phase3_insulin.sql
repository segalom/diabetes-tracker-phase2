-- Phase 3: Add insulin tracking without changing existing tables or rows.
-- Run once against diabetes_tracker.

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
