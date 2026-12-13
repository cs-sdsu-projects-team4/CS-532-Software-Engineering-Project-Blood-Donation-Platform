-- Explicit SQL for appointments (FR-11). The partial unique indexes on
-- (donor_user_id, scheduled_at) and (clinic_id, scheduled_at) WHERE
-- status='scheduled' enforce no double-booking at the DB level; CreateAppointment
-- surfaces a unique-violation the handler maps to 409 Conflict.

-- name: CreateAppointment :one
INSERT INTO appointments (request_id, donor_user_id, clinic_id, scheduled_at, slot_id)
VALUES (@request_id, @donor_user_id, @clinic_id, @scheduled_at, sqlc.narg('slot_id'))
RETURNING id, request_id, donor_user_id, clinic_id, scheduled_at, status, created_at, updated_at, slot_id, completed_at;

-- name: GetAppointment :one
SELECT id, request_id, donor_user_id, clinic_id, scheduled_at, status, created_at, updated_at, slot_id, completed_at
FROM appointments
WHERE id = @id;

-- name: GetDonorAppointmentDetail :one
-- A donor's single appointment with the clinic context they need to attend:
-- name, address, and coordinates for the map + directions. Ownership is checked
-- in the handler against the caller.
SELECT a.id, a.request_id, a.donor_user_id, a.clinic_id, a.scheduled_at,
    a.status, a.created_at, a.updated_at, a.completed_at,
    c.name AS clinic_name, c.address AS clinic_address,
    c.latitude AS clinic_latitude, c.longitude AS clinic_longitude,
    r.notes AS request_notes
FROM appointments a
JOIN clinics c ON c.id = a.clinic_id
JOIN blood_requests r ON r.id = a.request_id
WHERE a.id = @id;

-- name: ListAppointmentsForDonor :many
SELECT id, request_id, donor_user_id, clinic_id, scheduled_at, status, created_at, updated_at, slot_id, completed_at
FROM appointments
WHERE donor_user_id = @donor_user_id
ORDER BY scheduled_at
LIMIT @row_limit OFFSET @row_offset;

-- name: ListAppointmentsForClinic :many
SELECT id, request_id, donor_user_id, clinic_id, scheduled_at, status, created_at, updated_at, slot_id, completed_at
FROM appointments
WHERE clinic_id = @clinic_id
ORDER BY scheduled_at
LIMIT @row_limit OFFSET @row_offset;

-- name: SetAppointmentStatus :one
-- Cancel/complete/no_show. Cancelling frees the slot (it leaves the partial
-- unique index), so the time can be rebooked.
UPDATE appointments
SET status = @status, updated_at = now()
WHERE id = @id
RETURNING id, request_id, donor_user_id, clinic_id, scheduled_at, status, created_at, updated_at, slot_id, completed_at;

-- name: MarkAppointmentCompleted :one
-- Completing a donation: stamps completed_at (the actual donation time, shown in
-- records alongside the scheduled time) as well as the status.
UPDATE appointments
SET status = 'completed', completed_at = now(), updated_at = now()
WHERE id = @id
RETURNING id, request_id, donor_user_id, clinic_id, scheduled_at, status, created_at, updated_at, slot_id, completed_at;

-- name: CancelScheduledAppointmentsForRequest :exec
-- Cancels every still-scheduled appointment for a request. Used when a clinic
-- cancels the request, so donors aren't left with a booking for a dead request;
-- cancelling frees the slot (it leaves the status='scheduled' partial index).
UPDATE appointments
SET status = 'cancelled', updated_at = now()
WHERE request_id = @request_id AND status = 'scheduled';

-- name: DonorHasScheduledAppointment :one
-- A donor may hold at most one upcoming appointment at a time (FR-11 / rule:
-- one active booking). Cancelled/completed/no_show don't count.
SELECT EXISTS (
    SELECT 1 FROM appointments
    WHERE donor_user_id = @donor_user_id AND status = 'scheduled'
) AS exists;
