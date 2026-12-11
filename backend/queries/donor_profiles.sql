-- Explicit SQL for donor_profiles. latitude/longitude are plain nullable columns
-- (the source of truth for a donor's position); the PostGIS `location` geography
-- is derived from them in the same write so they never drift. Reads return the
-- plain lat/lng columns, which are nullable when a donor has set no location.

-- name: CreateDonorProfile :one
INSERT INTO donor_profiles (
    user_id, blood_type, is_age_eligible, is_available, travel_radius_m,
    latitude, longitude, location, last_donation_date
) VALUES (
    @user_id, @blood_type, @is_age_eligible, @is_available, @travel_radius_m,
    sqlc.narg('latitude'), sqlc.narg('longitude'),
    CASE
        WHEN sqlc.narg('longitude')::float8 IS NULL OR sqlc.narg('latitude')::float8 IS NULL THEN NULL
        ELSE ST_SetSRID(ST_MakePoint(sqlc.narg('longitude')::float8, sqlc.narg('latitude')::float8), 4326)::geography
    END,
    sqlc.narg('last_donation_date')
)
RETURNING
    user_id, blood_type, is_age_eligible, is_available, travel_radius_m,
    latitude, longitude, last_donation_date, created_at, updated_at;

-- name: GetDonorProfile :one
SELECT
    user_id, blood_type, is_age_eligible, is_available, travel_radius_m,
    latitude, longitude, last_donation_date, created_at, updated_at
FROM donor_profiles
WHERE user_id = @user_id;

-- name: UpdateDonorProfile :one
-- Full replace of the mutable fields (FR-02). The handler loads the current row,
-- applies the request patch, and writes the complete new state back.
UPDATE donor_profiles
SET
    blood_type         = @blood_type,
    is_available       = @is_available,
    travel_radius_m    = @travel_radius_m,
    latitude           = sqlc.narg('latitude'),
    longitude          = sqlc.narg('longitude'),
    location = CASE
        WHEN sqlc.narg('longitude')::float8 IS NULL OR sqlc.narg('latitude')::float8 IS NULL THEN NULL
        ELSE ST_SetSRID(ST_MakePoint(sqlc.narg('longitude')::float8, sqlc.narg('latitude')::float8), 4326)::geography
    END,
    last_donation_date = sqlc.narg('last_donation_date'),
    updated_at         = now()
WHERE user_id = @user_id
RETURNING
    user_id, blood_type, is_age_eligible, is_available, travel_radius_m,
    latitude, longitude, last_donation_date, created_at, updated_at;

-- name: SetDonorBloodType :exec
-- Set during stage-2 onboarding (the screening submission carries the donor's
-- self-reported blood type, which was moved out of the registration form).
UPDATE donor_profiles SET blood_type = @blood_type, updated_at = now()
WHERE user_id = @user_id;

-- name: SetDonorLastDonation :exec
-- Records a donation date on the donor's profile. Called when a clinic marks an
-- appointment completed (#2), so the donation-interval cooldown (56 days) is
-- enforced by matching from an authoritative, clinic-confirmed date rather than
-- a self-reported one.
UPDATE donor_profiles
SET last_donation_date = @last_donation_date, updated_at = now()
WHERE user_id = @user_id;

-- name: SetDonorLocation :exec
-- Donors never pick a location on a map; the web client captures the browser's
-- geolocation and writes it here (silently, on login). The coordinates are
-- private — used only for distance-to-clinic matching, never returned to anyone.
-- Touches only the position columns, leaving availability/radius/blood type as-is.
UPDATE donor_profiles
SET
    latitude  = @latitude,
    longitude = @longitude,
    location  = ST_SetSRID(ST_MakePoint(@longitude::float8, @latitude::float8), 4326)::geography,
    updated_at = now()
WHERE user_id = @user_id;
