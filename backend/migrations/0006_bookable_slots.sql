-- 0006_bookable_slots: clinic-defined bookable appointment slots (FR-11, #11).
--
-- A clinic publishes discrete date/time slots; a donor books one instead of
-- typing a free-form time. An appointment references the slot it filled; a
-- partial unique index guarantees a slot holds at most one active booking.

-- +goose Up
CREATE TABLE appointment_slots (
    id         BIGSERIAL PRIMARY KEY,
    clinic_id  BIGINT NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
    starts_at  TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_slots_clinic ON appointment_slots (clinic_id, starts_at);

ALTER TABLE appointments
    ADD COLUMN slot_id BIGINT REFERENCES appointment_slots(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX appointments_slot_active ON appointments (slot_id)
    WHERE slot_id IS NOT NULL AND status = 'scheduled';

-- +goose Down
DROP INDEX IF EXISTS appointments_slot_active;
ALTER TABLE appointments DROP COLUMN slot_id;
DROP TABLE appointment_slots;
