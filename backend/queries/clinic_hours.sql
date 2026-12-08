-- Explicit SQL for clinic booking mode + recurring weekly hours (#3).

-- name: GetClinicBookingMode :one
SELECT booking_mode FROM clinics WHERE id = @id;

-- name: SetClinicBookingMode :exec
UPDATE clinics SET booking_mode = @booking_mode, updated_at = now() WHERE id = @id;

-- name: ListClinicHours :many
SELECT id, clinic_id, weekday, opens_minute, closes_minute
FROM clinic_hours
WHERE clinic_id = @clinic_id
ORDER BY weekday;

-- name: DeleteClinicHours :exec
DELETE FROM clinic_hours WHERE clinic_id = @clinic_id;

-- name: InsertClinicHours :one
INSERT INTO clinic_hours (clinic_id, weekday, opens_minute, closes_minute)
VALUES (@clinic_id, @weekday, @opens_minute, @closes_minute)
RETURNING id, clinic_id, weekday, opens_minute, closes_minute;
