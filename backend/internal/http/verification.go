package http

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"net/http"
	"time"

	"github.com/blood-donation/backend/internal/email"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5/pgtype"
)

const (
	purposeVerifyEmail   = "verify_email"
	purposePasswordReset = "password_reset"
	verifyTokenTTL       = 24 * time.Hour
)

// newAuthToken returns a random token to email and its sha256 hash to store.
func newAuthToken() (raw, hash string) {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	raw = hex.EncodeToString(b)
	return raw, hashAuthToken(raw)
}

func hashAuthToken(raw string) string {
	sum := sha256.Sum256([]byte(raw))
	return hex.EncodeToString(sum[:])
}

// issueAuthToken stores a single-use token for a purpose and returns the raw
// value to embed in an email link.
func (h *apiHandler) issueAuthToken(ctx context.Context, userID int64, purpose string, ttl time.Duration) (string, error) {
	raw, hash := newAuthToken()
	if _, err := h.queries.CreateAuthToken(ctx, store.CreateAuthTokenParams{
		UserID:    userID,
		TokenHash: hash,
		Purpose:   purpose,
		ExpiresAt: pgtype.Timestamptz{Time: time.Now().Add(ttl), Valid: true},
	}); err != nil {
		return "", err
	}
	return raw, nil
}

var errAuthToken = errors.New("invalid or expired token")

// consumeAuthToken validates a raw token for a purpose and marks it used,
// returning the owning user id. Expired/used/wrong-purpose/unknown → error.
func (h *apiHandler) consumeAuthToken(ctx context.Context, raw, purpose string) (int64, error) {
	tok, err := h.queries.GetAuthTokenByHash(ctx, hashAuthToken(raw))
	if err != nil {
		return 0, errAuthToken
	}
	if tok.Purpose != purpose || tok.UsedAt.Valid || tok.ExpiresAt.Time.Before(time.Now()) {
		return 0, errAuthToken
	}
	if err := h.queries.MarkAuthTokenUsed(ctx, tok.ID); err != nil {
		return 0, err
	}
	return tok.UserID, nil
}

// sendVerificationEmail issues a token and emails a verification link (best-effort).
func (h *apiHandler) sendVerificationEmail(ctx context.Context, userID int64, to string) {
	if h.mailer == nil {
		return
	}
	raw, err := h.issueAuthToken(ctx, userID, purposeVerifyEmail, verifyTokenTTL)
	if err != nil {
		h.logger.Error("issue verify token", "user", userID, "err", err)
		return
	}
	url := h.appBaseURL + "/verify-email?token=" + raw
	// Dev convenience: with no real SMTP, log the link so it's testable locally.
	// (Never logged once a real mailer is configured — tokens stay out of logs.)
	if _, logOnly := h.mailer.(*email.LogMailer); logOnly {
		h.logger.Info("verification link (SMTP not configured)", "url", url)
	}
	msg := email.VerifyEmail(url)
	msg.To = to
	if err := h.mailer.Send(ctx, msg); err != nil {
		h.logger.Error("send verify email", "user", userID, "err", err)
	}
}

type verifyEmailBody struct {
	Token string `json:"token"`
}

// verifyEmail handles POST /api/v1/auth/verify-email (public).
func (h *apiHandler) verifyEmail(w http.ResponseWriter, r *http.Request) {
	var body verifyEmailBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if body.Token == "" {
		writeError(w, http.StatusBadRequest, "invalid_request", "token is required")
		return
	}
	userID, err := h.consumeAuthToken(r.Context(), body.Token, purposeVerifyEmail)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_token",
			"this verification link is invalid or has expired")
		return
	}
	if err := h.queries.SetEmailVerified(r.Context(), userID); err != nil {
		h.serverError(w, "set email verified", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}

type resendVerificationBody struct {
	Email string `json:"email"`
}

// resendVerification handles POST /api/v1/auth/resend-verification (public).
// Always 204 — never reveals whether an account exists or is already verified.
func (h *apiHandler) resendVerification(w http.ResponseWriter, r *http.Request) {
	var body resendVerificationBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if addr, ok := validEmail(body.Email); ok {
		if u, err := h.queries.GetUserByEmail(r.Context(), addr); err == nil && !u.EmailVerified {
			h.sendVerificationEmail(r.Context(), u.ID, u.Email)
		}
	}
	w.WriteHeader(http.StatusNoContent)
}
