-- 0004_clinic_crud: soft-delete support for clinics.
--
-- A clinic is never hard-deleted because blood_requests, clinic_members, and
-- activity_logs reference it and we want history to survive (NFR-05). Instead we
-- stamp deleted_at; reads filter it out so a "deleted" clinic disappears from the
-- admin UI while its rows stay intact.

-- +goose Up
ALTER TABLE clinics ADD COLUMN deleted_at TIMESTAMPTZ;
CREATE INDEX idx_clinics_active ON clinics (id) WHERE deleted_at IS NULL;

-- +goose Down
DROP INDEX IF EXISTS idx_clinics_active;
ALTER TABLE clinics DROP COLUMN deleted_at;
