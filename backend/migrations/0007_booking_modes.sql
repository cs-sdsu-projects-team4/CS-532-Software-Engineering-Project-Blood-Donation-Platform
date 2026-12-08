-- 0007_booking_modes: a clinic chooses how donors may book (#3).
--   slots     — donors pick from explicit published slots (migration 0006)
--   recurring — donors pick any time within weekly open hours
--   anytime   — donors pick any future time
-- Times are stored as minutes-from-midnight to avoid timezone-of-day ambiguity.

-- +goose Up
CREATE TYPE booking_mode AS ENUM ('slots', 'recurring', 'anytime');
ALTER TABLE clinics ADD COLUMN booking_mode booking_mode NOT NULL DEFAULT 'slots';

CREATE TABLE clinic_hours (
    id            BIGSERIAL PRIMARY KEY,
    clinic_id     BIGINT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
    weekday       SMALLINT NOT NULL CHECK (weekday BETWEEN 0 AND 6), -- 0 = Sunday
    opens_minute  INT NOT NULL CHECK (opens_minute BETWEEN 0 AND 1439),
    closes_minute INT NOT NULL CHECK (closes_minute BETWEEN 1 AND 1440),
    UNIQUE (clinic_id, weekday),
    CHECK (closes_minute > opens_minute)
);
CREATE INDEX idx_clinic_hours_clinic ON clinic_hours (clinic_id);

-- +goose Down
DROP TABLE clinic_hours;
ALTER TABLE clinics DROP COLUMN booking_mode;
DROP TYPE booking_mode;
