-- Explicit SQL for donation records (completed appointments). A "donation" is an
-- appointment with status='completed'; these feed the donor and clinic Records
-- pages. completed_at is the actual donation time, scheduled_at the booked time.

-- name: ListDonorDonations :many
-- A donor's own donation history, newest first (donor Records list).
SELECT a.id, a.request_id, a.clinic_id, a.scheduled_at, a.completed_at,
    c.name AS clinic_name
FROM appointments a
JOIN clinics c ON c.id = a.clinic_id
WHERE a.donor_user_id = @donor_user_id AND a.status = 'completed'
ORDER BY a.completed_at DESC NULLS LAST
LIMIT @row_limit OFFSET @row_offset;

-- name: GetDonorDonationDetail :one
-- One donation from the donor's side: clinic context (name/address/coords for the
-- map) plus the optional clinic comment on the request. Ownership checked in the
-- handler against the caller.
SELECT a.id, a.request_id, a.donor_user_id, a.clinic_id, a.scheduled_at,
    a.completed_at, c.name AS clinic_name, c.address AS clinic_address,
    c.latitude AS clinic_latitude, c.longitude AS clinic_longitude,
    r.notes AS request_notes
FROM appointments a
JOIN clinics c ON c.id = a.clinic_id
JOIN blood_requests r ON r.id = a.request_id
WHERE a.id = @id AND a.status = 'completed';

-- name: ListClinicDonations :many
-- Donations a clinic received, newest first (clinic Records list).
SELECT a.id, a.request_id, a.donor_user_id, a.scheduled_at, a.completed_at,
    u.full_name AS donor_name, dp.blood_type AS donor_blood_type
FROM appointments a
JOIN users u ON u.id = a.donor_user_id
LEFT JOIN donor_profiles dp ON dp.user_id = a.donor_user_id
WHERE a.clinic_id = @clinic_id AND a.status = 'completed'
ORDER BY a.completed_at DESC NULLS LAST
LIMIT @row_limit OFFSET @row_offset;

-- name: GetClinicDonationDetail :one
-- One donation from the clinic's side, with the donor's full contact + blood type
-- and the request comment. The clinic ownership check is in the handler
-- (a.clinic_id must match the caller's clinic). Screening answers are fetched
-- separately via GetLatestScreeningResponse.
SELECT a.id, a.request_id, a.clinic_id, a.donor_user_id, a.scheduled_at,
    a.completed_at, u.full_name AS donor_name, u.email AS donor_email,
    u.phone AS donor_phone, dp.blood_type AS donor_blood_type,
    r.notes AS request_notes
FROM appointments a
JOIN users u ON u.id = a.donor_user_id
LEFT JOIN donor_profiles dp ON dp.user_id = a.donor_user_id
JOIN blood_requests r ON r.id = a.request_id
WHERE a.id = @id AND a.status = 'completed';

-- name: ListDonationsByDonor :many
-- Every completed donation a donor has made, across clinics — the "unified donor
-- history" a clinic staffer opens from a donation. Clinic name + both times only.
SELECT a.id, a.clinic_id, a.scheduled_at, a.completed_at, c.name AS clinic_name
FROM appointments a
JOIN clinics c ON c.id = a.clinic_id
WHERE a.donor_user_id = @donor_user_id AND a.status = 'completed'
ORDER BY a.completed_at DESC NULLS LAST
LIMIT @row_limit OFFSET @row_offset;
