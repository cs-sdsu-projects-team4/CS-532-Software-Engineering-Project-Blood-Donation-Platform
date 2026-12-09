package http

import (
	"net/http"
	"time"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/email"
	"github.com/blood-donation/backend/internal/store"
)

const resetTokenTTL = time.Hour

type forgotPasswordBody struct {
	Email string `json:"email"`
}

// forgotPassword handles POST /api/v1/auth/forgot-password (public). Always 204
// so it never reveals whether an account exists.
func (h *apiHandler) forgotPassword(w http.ResponseWriter, r *http.Request) {
	var body forgotPasswordBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if addr, ok := validEmail(body.Email); ok {
		if u, err := h.queries.GetUserByEmail(r.Context(), addr); err == nil {
			if raw, err := h.issueAuthToken(r.Context(), u.ID, purposePasswordReset, resetTokenTTL); err == nil {
				url := h.appBaseURL + "/reset-password?token=" + raw
				if _, logOnly := h.mailer.(*email.LogMailer); logOnly {
					h.logger.Info("password reset link (SMTP not configured)", "url", url)
				}
				if h.mailer != nil {
					msg := email.PasswordReset(url)
					msg.To = u.Email
					if err := h.mailer.Send(r.Context(), msg); err != nil {
						h.logger.Error("send reset email", "user", u.ID, "err", err)
					}
				}
			}
		}
	}
	w.WriteHeader(http.StatusNoContent)
}

type resetPasswordBody struct {
	Token       string `json:"token"`
	NewPassword string `json:"new_password"`
}

// resetPassword handles POST /api/v1/auth/reset-password (public).
func (h *apiHandler) resetPassword(w http.ResponseWriter, r *http.Request) {
	var body resetPasswordBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if len(body.NewPassword) < minPasswordLen {
		writeError(w, http.StatusBadRequest, "invalid_request", "password must be at least 8 characters")
		return
	}
	userID, err := h.consumeAuthToken(r.Context(), body.Token, purposePasswordReset)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_token",
			"this reset link is invalid or has expired")
		return
	}
	hash, err := auth.HashPassword(body.NewPassword)
	if err != nil {
		h.serverError(w, "hash password", err)
		return
	}
	if err := h.queries.UpdateUserPassword(r.Context(), store.UpdateUserPasswordParams{
		PasswordHash: hash,
		ID:           userID,
	}); err != nil {
		h.serverError(w, "update password", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
