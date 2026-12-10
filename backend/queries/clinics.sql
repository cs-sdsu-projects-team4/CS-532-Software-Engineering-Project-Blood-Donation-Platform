-- Explicit SQL for clinics and clinic membership. latitude/longitude are plain
-- nullable columns; the PostGIS `location` geography is derived from them in the
-- same write. Clinic creation and staff assignment are system_admin actions;
-- membership drives the clinic RBAC checks used in PR3 (FR-05, FR-06).

-- name: CreateClinic :one
INSERT INTO clinics (name, contact_email, contact_phone, address, latitude, longitude, location)
VALUES (
    @name, @contact_email, @contact_phone, @address,
    sqlc.narg('latitude'), sqlc.narg('longitude'),
    CASE
        WHEN sqlc.narg('longitude')::float8 IS NULL OR sqlc.narg('latitude')::float8 IS NULL THEN NULL
        ELSE ST_SetSRID(ST_MakePoint(sqlc.narg('longitude')::float8, sqlc.narg('latitude')::float8), 4326)::geography
    END
)
RETURNING id, name, contact_email, contact_phone, address, latitude, longitude, created_at, updated_at;

-- name: GetClinic :one
SELECT id, name, contact_email, contact_phone, address, latitude, longitude, created_at, updated_at
FROM clinics
WHERE id = @id AND deleted_at IS NULL;

-- name: ListClinics :many
-- System-admin clinic directory (soft-deleted clinics excluded).
SELECT id, name, contact_email, contact_phone, address, latitude, longitude, created_at, updated_at
FROM clinics
WHERE deleted_at IS NULL
ORDER BY name;

-- name: UpdateClinic :one
-- Edit a clinic's details; recomputes the PostGIS location from the new
-- coordinates. Only affects a clinic that is not soft-deleted.
UPDATE clinics
SET name = @name,
    contact_email = @contact_email,
    contact_phone = @contact_phone,
    address = @address,
    latitude = sqlc.narg('latitude'),
    longitude = sqlc.narg('longitude'),
    location = CASE
        WHEN sqlc.narg('longitude')::float8 IS NULL OR sqlc.narg('latitude')::float8 IS NULL THEN NULL
        ELSE ST_SetSRID(ST_MakePoint(sqlc.narg('longitude')::float8, sqlc.narg('latitude')::float8), 4326)::geography
    END,
    updated_at = now()
WHERE id = @id AND deleted_at IS NULL
RETURNING id, name, contact_email, contact_phone, address, latitude, longitude, created_at, updated_at;

-- name: SoftDeleteClinic :one
-- Marks a clinic deleted (reads filter it out). Returns the id so a missing or
-- already-deleted clinic yields no rows (handler maps that to 404).
UPDATE clinics
SET deleted_at = now(), updated_at = now()
WHERE id = @id AND deleted_at IS NULL
RETURNING id;

-- name: ListClinicMembers :many
-- Staff of a clinic with their account details (system_admin / clinic_admin view).
SELECT cm.id, cm.clinic_id, cm.user_id, cm.role, cm.created_at,
    u.full_name, u.email
FROM clinic_members cm
JOIN users u ON u.id = cm.user_id AND u.deleted_at IS NULL
WHERE cm.clinic_id = @clinic_id
ORDER BY cm.created_at;

-- name: AddClinicMember :one
INSERT INTO clinic_members (clinic_id, user_id, role)
VALUES (@clinic_id, @user_id, @role)
RETURNING id, clinic_id, user_id, role, created_at;

-- name: UpdateClinicMemberRole :one
-- Change a staff member's clinic role (clinic_employee <-> clinic_admin), keyed
-- by clinic + user so one clinic can't edit another's membership. Returns the
-- joined account details for the response.
UPDATE clinic_members cm
SET role = @role
FROM users u
WHERE cm.user_id = u.id
    AND cm.clinic_id = @clinic_id
    AND cm.user_id = @user_id
RETURNING cm.id, cm.clinic_id, cm.user_id, cm.role, cm.created_at,
    u.full_name, u.email;

-- name: RemoveClinicMember :one
-- Removes a staff member from a clinic (the user account itself is untouched).
-- Returns the id so a missing membership yields no rows -> 404.
DELETE FROM clinic_members
WHERE clinic_id = @clinic_id AND user_id = @user_id
RETURNING id;

-- name: RemoveClinicMembershipsForUser :exec
-- Drops a user from any clinic staff, used when the account itself is deleted so
-- no orphaned membership is left behind (#1). A user staffs at most one clinic in
-- the MVP, but this clears all rows defensively and is a no-op for non-staff.
DELETE FROM clinic_members
WHERE user_id = @user_id;

-- name: GetClinicMembershipByUser :one
-- Returns the clinic a staff user belongs to and their clinic role. Used by the
-- clinic RBAC checks; a user staffs at most one clinic in the MVP.
SELECT id, clinic_id, user_id, role, created_at
FROM clinic_members
WHERE user_id = @user_id;
