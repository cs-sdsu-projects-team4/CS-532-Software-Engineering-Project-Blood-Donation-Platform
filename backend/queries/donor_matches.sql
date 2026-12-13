-- Explicit SQL for donor_matches — the output of the deterministic matching
-- pipeline (FR-07/08) and the donor's accept/decline surface (FR-10).

-- name: MatchRequestDonors :many
-- The pipeline's DB step: for an APPROVED request, record a match for every
-- eligible donor within its radius. Blood compatibility is resolved in Go
-- (domain.CompatibleDonorTypes) and passed as the allowed donor types, so the
-- authoritative matrix stays in one place. DB-level filters: available,
-- age-eligible, compatible type, not a recent donor, no flagged latest screening
-- (FR-04), and within radius via PostGIS ST_DWithin. distance_m is captured now
-- so results stay stable. ON CONFLICT keeps a donor to one match per request, so
-- re-running is safe.
INSERT INTO donor_matches (request_id, donor_user_id, distance_m)
SELECT
    r.id, dp.user_id, ST_Distance(dp.location, r.location)
FROM blood_requests r
JOIN donor_profiles dp
    ON dp.is_available
    AND dp.is_age_eligible
    AND dp.blood_type = ANY(@compatible_types::text[])
    AND (
        sqlc.narg('recent_cutoff')::date IS NULL
        OR dp.last_donation_date IS NULL
        OR dp.last_donation_date <= sqlc.narg('recent_cutoff')
    )
    AND dp.location IS NOT NULL
    AND ST_DWithin(dp.location, r.location, r.radius_m)
-- Exclude donors whose account was deleted: a soft-deleted user keeps its
-- donor_profile row (with its old location/contact), and without this join a
-- re-registered donor's match would resolve to the stale account (#3).
JOIN users du
    ON du.id = dp.user_id AND du.deleted_at IS NULL
LEFT JOIN LATERAL (
    SELECT sr.has_flags
    FROM screening_responses sr
    WHERE sr.donor_user_id = dp.user_id
    ORDER BY sr.submitted_at DESC
    LIMIT 1
) s ON TRUE
WHERE r.id = @request_id
    AND r.status = 'approved'
    AND r.location IS NOT NULL
    AND (s.has_flags IS NULL OR s.has_flags = FALSE)
ON CONFLICT (request_id, donor_user_id) DO NOTHING
RETURNING id, request_id, donor_user_id, distance_m, status, notified_at, responded_at, created_at;

-- name: GetDonorMatch :one
SELECT id, request_id, donor_user_id, distance_m, status, notified_at, responded_at, created_at
FROM donor_matches
WHERE id = @id;

-- name: ListMatchesForRequest :many
-- Clinic-side view: matched donors for a request with contact details, nearest
-- first, so staff can follow up.
SELECT dm.id, dm.request_id, dm.donor_user_id, dm.distance_m, dm.status,
    dm.notified_at, dm.responded_at,
    u.full_name, u.email, u.phone
FROM donor_matches dm
JOIN users u ON u.id = dm.donor_user_id AND u.deleted_at IS NULL
WHERE dm.request_id = @request_id
ORDER BY dm.distance_m NULLS LAST
LIMIT @row_limit OFFSET @row_offset;

-- name: ListMatchesForDonor :many
-- Donor-side view: "my matches" with the request context they need to respond.
-- Clinic coordinates ride along so the booking UI can show where the donor
-- would go (the donor's own location is never exposed).
SELECT dm.id, dm.request_id, dm.distance_m, dm.status, dm.notified_at, dm.responded_at,
    r.blood_type, r.urgency, r.needed_by, r.notes, r.clinic_id, c.name AS clinic_name,
    c.latitude AS clinic_latitude, c.longitude AS clinic_longitude
FROM donor_matches dm
JOIN blood_requests r ON r.id = dm.request_id
JOIN clinics c ON c.id = r.clinic_id
WHERE dm.donor_user_id = @donor_user_id
    -- Hide matches whose request is no longer live, so a cancelled (or expired)
    -- request disappears from the donor's list.
    AND r.status NOT IN ('cancelled', 'expired')
ORDER BY dm.notified_at DESC
LIMIT @row_limit OFFSET @row_offset;

-- name: RespondToMatch :one
-- Donor accepts/declines (FR-10). Guards ensure only the owning donor can respond
-- and only from the 'notified' state, so a response can't be replayed or forged.
UPDATE donor_matches
SET status = @status, responded_at = now()
WHERE id = @id AND donor_user_id = @donor_user_id AND status = 'notified'
RETURNING id, request_id, donor_user_id, distance_m, status, notified_at, responded_at, created_at;

-- name: MarkMatchAccepted :one
-- Accept a match as part of booking, so a donor books in one step instead of
-- accepting then booking separately (#3). Idempotent: accepts from 'notified' or
-- an already-'accepted' match, so re-booking after a cancel still works. Only the
-- owning donor can do this.
UPDATE donor_matches
SET status = 'accepted', responded_at = now()
WHERE id = @id AND donor_user_id = @donor_user_id
    AND status IN ('notified', 'accepted')
RETURNING id, request_id, donor_user_id, distance_m, status, notified_at, responded_at, created_at;

-- name: ResetMatchForRebooking :exec
-- When an appointment is cancelled, return the donor's match to 'notified' so the
-- clinic no longer counts them as committed and the donor can book again (#2). A
-- no-op when no match exists (e.g. a booking made from an open request).
UPDATE donor_matches
SET status = 'notified', responded_at = NULL
WHERE request_id = @request_id AND donor_user_id = @donor_user_id
    AND status = 'accepted';

-- name: ListOpenRequestsForDonor :many
-- Approved requests a donor is eligible for but not yet matched to, so donors
-- who registered after approval still see open opportunities (#10). Blood
-- compatibility is applied in Go (domain matrix); distance_m helps sort.
SELECT r.id, r.blood_type, r.urgency, r.needed_by, r.radius_m, r.clinic_id,
    c.name AS clinic_name, dp.blood_type AS donor_blood_type,
    ST_Distance(dp.location, r.location)::float8 AS distance_m
FROM blood_requests r
JOIN clinics c ON c.id = r.clinic_id
JOIN donor_profiles dp ON dp.user_id = @donor_user_id
LEFT JOIN LATERAL (
    SELECT sr.has_flags FROM screening_responses sr
    WHERE sr.donor_user_id = dp.user_id
    ORDER BY sr.submitted_at DESC LIMIT 1
) s ON TRUE
WHERE r.status = 'approved' AND r.location IS NOT NULL
    AND dp.is_available AND dp.is_age_eligible AND dp.location IS NOT NULL
    AND ST_DWithin(dp.location, r.location, r.radius_m)
    AND (s.has_flags IS NULL OR s.has_flags = FALSE)
    -- Hide requests whose needed-by has already passed (#3).
    AND (r.needed_by IS NULL OR r.needed_by >= now())
    AND NOT EXISTS (
        SELECT 1 FROM donor_matches dm
        WHERE dm.request_id = r.id AND dm.donor_user_id = @donor_user_id
    )
ORDER BY distance_m NULLS LAST;

-- name: CreateDonorMatchResponse :one
-- Donor responds to an OPEN request (#10): records a match in the given state,
-- but only if the donor is still eligible and within radius. Blood compatibility
-- is verified in Go before calling. ON CONFLICT keeps one match per request.
INSERT INTO donor_matches (request_id, donor_user_id, distance_m, status, responded_at)
SELECT r.id, dp.user_id, ST_Distance(dp.location, r.location), @status::match_status, now()
FROM blood_requests r
JOIN donor_profiles dp ON dp.user_id = @donor_user_id
LEFT JOIN LATERAL (
    SELECT sr.has_flags FROM screening_responses sr
    WHERE sr.donor_user_id = dp.user_id
    ORDER BY sr.submitted_at DESC LIMIT 1
) s ON TRUE
WHERE r.id = @request_id AND r.status = 'approved' AND r.location IS NOT NULL
    AND dp.is_available AND dp.is_age_eligible AND dp.location IS NOT NULL
    AND ST_DWithin(dp.location, r.location, r.radius_m)
    AND (s.has_flags IS NULL OR s.has_flags = FALSE)
ON CONFLICT (request_id, donor_user_id) DO NOTHING
RETURNING id, request_id, donor_user_id, distance_m, status, notified_at, responded_at, created_at;
