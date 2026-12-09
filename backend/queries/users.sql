-- Explicit SQL for the `users` table. sqlc reads these annotations and generates
-- type-safe Go into internal/store. Never hand-edit the generated output.
-- Reads exclude soft-deleted rows (deleted_at) so a removed account is gone.

-- name: CreateUser :one
INSERT INTO users (email, password_hash, role, full_name, phone, email_verified)
VALUES (@email, @password_hash, @role, @full_name, @phone, @email_verified)
RETURNING id, email, role, full_name, phone, created_at, updated_at;

-- name: GetUserByEmail :one
-- Used by login; this is the ONE place password_hash is read out.
SELECT id, email, password_hash, role, full_name, phone, email_verified, created_at, updated_at
FROM users
WHERE email = @email AND deleted_at IS NULL;

-- name: GetUserByID :one
SELECT id, email, role, full_name, phone, created_at, updated_at
FROM users
WHERE id = @id AND deleted_at IS NULL;

-- name: GetUserCredentials :one
-- Current password hash for the caller, used to verify before a password change.
SELECT id, email, password_hash
FROM users
WHERE id = @id AND deleted_at IS NULL;

-- name: EmailExists :one
SELECT EXISTS (
    SELECT 1 FROM users WHERE email = @email AND deleted_at IS NULL
) AS exists;

-- name: PhoneExists :one
SELECT EXISTS (
    SELECT 1 FROM users WHERE phone = @phone AND deleted_at IS NULL
) AS exists;

-- name: UpdateUserAccount :one
-- Change the caller's own name/email/phone (never role or blood type).
UPDATE users
SET email = @email, full_name = @full_name, phone = @phone, updated_at = now()
WHERE id = @id AND deleted_at IS NULL
RETURNING id, email, role, full_name, phone, created_at, updated_at;

-- name: UpdateUserPassword :exec
UPDATE users
SET password_hash = @password_hash, updated_at = now()
WHERE id = @id AND deleted_at IS NULL;

-- name: SoftDeleteUser :one
-- Marks an account deleted so its email/phone free up; returns the id (no rows
-- when already deleted or missing).
UPDATE users
SET deleted_at = now(), updated_at = now()
WHERE id = @id AND deleted_at IS NULL
RETURNING id;

-- name: SetUserPhone :exec
UPDATE users SET phone = @phone, updated_at = now() WHERE id = @id AND deleted_at IS NULL;
