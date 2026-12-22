-- Phase 5.1: Add medication and lifestyle tracking tables.
-- Safe to run once on an existing Phase 1-4 database. Does not alter or delete
-- existing tables or records.

BEGIN;

CREATE TABLE IF NOT EXISTS medication_record (
 id BIGSERIAL PRIMARY KEY,
 medication_name VARCHAR(150) NOT NULL CHECK (length(trim(medication_name)) > 0),
 medication_category VARCHAR(50) NOT NULL CHECK (
  medication_category IN (
   'oral_diabetes',
   'injectable_non_insulin_diabetes',
   'blood_pressure',
   'cholesterol',
   'other'
  )
 ),
 dosage_amount NUMERIC(12,4) NOT NULL CHECK (dosage_amount > 0),
 dosage_unit VARCHAR(30) NOT NULL CHECK (length(trim(dosage_unit)) > 0),
 administration_datetime TIMESTAMPTZ NOT NULL,
 administration_route VARCHAR(50) NOT NULL CHECK (length(trim(administration_route)) > 0),
 notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS medication_record_datetime_idx
 ON medication_record(administration_datetime);
CREATE INDEX IF NOT EXISTS medication_record_name_datetime_idx
 ON medication_record(medication_name, administration_datetime);

CREATE TABLE IF NOT EXISTS physical_activity (
 id BIGSERIAL PRIMARY KEY,
 entry_date DATE NOT NULL,
 activity_type VARCHAR(20) NOT NULL CHECK (
  activity_type IN ('walking','running','cycling','swimming','gym','gardening','other')
 ),
 start_time TIME NOT NULL,
 duration_minutes SMALLINT NOT NULL CHECK (duration_minutes BETWEEN 1 AND 1440),
 intensity VARCHAR(10) NOT NULL CHECK (intensity IN ('light','moderate','vigorous')),
 notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS physical_activity_date_idx
 ON physical_activity(entry_date);

CREATE TABLE IF NOT EXISTS weight_measurement (
 id BIGSERIAL PRIMARY KEY,
 measurement_date DATE NOT NULL,
 measurement_time TIME NOT NULL,
 weight_kg NUMERIC(7,3) NOT NULL CHECK (weight_kg > 0 AND weight_kg <= 1000),
 notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS weight_measurement_date_idx
 ON weight_measurement(measurement_date);

CREATE TABLE IF NOT EXISTS blood_pressure_measurement (
 id BIGSERIAL PRIMARY KEY,
 measurement_date DATE NOT NULL,
 measurement_time TIME NOT NULL,
 systolic SMALLINT NOT NULL CHECK (systolic BETWEEN 40 AND 300),
 diastolic SMALLINT NOT NULL CHECK (diastolic BETWEEN 20 AND 200),
 pulse SMALLINT CHECK (pulse IS NULL OR pulse BETWEEN 20 AND 250),
 notes TEXT NOT NULL DEFAULT '' CHECK (length(notes) <= 2000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 CHECK (systolic > diastolic)
);

CREATE INDEX IF NOT EXISTS blood_pressure_measurement_date_idx
 ON blood_pressure_measurement(measurement_date);

CREATE TABLE IF NOT EXISTS lifestyle_entry (
 id BIGSERIAL PRIMARY KEY,
 entry_date DATE NOT NULL UNIQUE,
 sleep_hours NUMERIC(4,2) CHECK (sleep_hours IS NULL OR sleep_hours BETWEEN 0 AND 24),
 stress_level SMALLINT CHECK (stress_level IS NULL OR stress_level BETWEEN 1 AND 5),
 illness_notes TEXT NOT NULL DEFAULT '' CHECK (length(illness_notes) <= 5000),
 general_notes TEXT NOT NULL DEFAULT '' CHECK (length(general_notes) <= 5000),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;
