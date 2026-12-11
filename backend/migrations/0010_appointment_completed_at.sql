-- 0010_appointment_completed_at: record when a donation actually happened.
--
-- The donation records feature (donor + clinic) needs the real donation time, not
-- just the originally scheduled slot. We stamp completed_at the moment clinic staff
-- confirm an appointment completed, so records can show "appointment time" vs
-- "actual donation time". Nullable: only completed appointments have it.

-- +goose Up
ALTER TABLE appointments ADD COLUMN completed_at TIMESTAMPTZ;

-- +goose Down
ALTER TABLE appointments DROP COLUMN completed_at;
