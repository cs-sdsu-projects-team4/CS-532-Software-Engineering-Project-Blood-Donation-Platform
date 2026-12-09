-- 0008_email_verification: verify email before login + single-use auth tokens.
--
-- email_verified gates login (Batch B). Existing accounts are marked verified so
-- current logins keep working; admin-created staff and OAuth users are created
-- verified; self-registered donors start unverified. auth_tokens holds opaque,
-- single-use, hashed tokens for email verification and (Batch C) password reset.

-- +goose Up
ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT false;
UPDATE users SET email_verified = true;

CREATE TABLE auth_tokens (
    id         BIGSERIAL PRIMARY KEY,
    user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,  -- sha256 of the random token sent by email
    purpose    TEXT NOT NULL CHECK (purpose IN ('verify_email', 'password_reset')),
    expires_at TIMESTAMPTZ NOT NULL,
    used_at    TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_auth_tokens_user ON auth_tokens (user_id, purpose);

-- +goose Down
DROP TABLE auth_tokens;
ALTER TABLE users DROP COLUMN email_verified;
