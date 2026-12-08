-- 0005_account_softdelete: soft-delete for user accounts + reusable identifiers.
--
-- Accounts are never hard-deleted (blood_requests.created_by is ON DELETE
-- RESTRICT, and we keep history). Instead we stamp deleted_at. To let a removed
-- account's email AND phone be reused, the plain UNIQUE(email) is replaced with
-- a partial unique index scoped to live rows, and phone gets the same treatment
-- (NULL phones are exempt).

-- +goose Up
ALTER TABLE users ADD COLUMN deleted_at TIMESTAMPTZ;

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_email_key;
CREATE UNIQUE INDEX users_email_active_key ON users (email) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX users_phone_active_key ON users (phone)
    WHERE phone IS NOT NULL AND deleted_at IS NULL;

-- +goose Down
DROP INDEX IF EXISTS users_phone_active_key;
DROP INDEX IF EXISTS users_email_active_key;
ALTER TABLE users ADD CONSTRAINT users_email_key UNIQUE (email);
ALTER TABLE users DROP COLUMN deleted_at;
