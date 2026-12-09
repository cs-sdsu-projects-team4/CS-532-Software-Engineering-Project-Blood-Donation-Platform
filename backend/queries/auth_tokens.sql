-- Single-use, hashed tokens for email verification and password reset (Batch B/C).

-- name: CreateAuthToken :one
INSERT INTO auth_tokens (user_id, token_hash, purpose, expires_at)
VALUES (@user_id, @token_hash, @purpose, @expires_at)
RETURNING id, user_id, token_hash, purpose, expires_at, used_at, created_at;

-- name: GetAuthTokenByHash :one
SELECT id, user_id, token_hash, purpose, expires_at, used_at, created_at
FROM auth_tokens
WHERE token_hash = @token_hash;

-- name: MarkAuthTokenUsed :exec
UPDATE auth_tokens SET used_at = now() WHERE id = @id;

-- name: SetEmailVerified :exec
UPDATE users SET email_verified = true, updated_at = now() WHERE id = @id;
