-- Explicit SQL for clinic-published bookable appointment slots (#11).

-- name: CreateAppointmentSlot :one
INSERT INTO appointment_slots (clinic_id, starts_at)
VALUES (@clinic_id, @starts_at)
RETURNING id, clinic_id, starts_at, created_at;

-- name: GetAppointmentSlot :one
SELECT id, clinic_id, starts_at, created_at
FROM appointment_slots
WHERE id = @id;

-- name: ListClinicSlots :many
-- Clinic-staff view: every slot with whether it currently holds a booking.
SELECT s.id, s.clinic_id, s.starts_at, s.created_at,
    EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.slot_id = s.id AND a.status = 'scheduled'
    ) AS booked
FROM appointment_slots s
WHERE s.clinic_id = @clinic_id
ORDER BY s.starts_at;

-- name: ListOpenSlotsForClinic :many
-- Donor view: future, unbooked slots at a clinic, earliest first.
SELECT s.id, s.clinic_id, s.starts_at, s.created_at
FROM appointment_slots s
WHERE s.clinic_id = @clinic_id
    AND s.starts_at > now()
    AND NOT EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.slot_id = s.id AND a.status = 'scheduled'
    )
ORDER BY s.starts_at;

-- name: DeleteAppointmentSlot :one
-- Removes a slot the clinic owns, unless it currently holds a booking.
DELETE FROM appointment_slots
WHERE appointment_slots.id = @id AND appointment_slots.clinic_id = @clinic_id
    AND NOT EXISTS (
        SELECT 1 FROM appointments a
        WHERE a.slot_id = appointment_slots.id AND a.status = 'scheduled'
    )
RETURNING appointment_slots.id;
