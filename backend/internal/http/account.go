package http

import (
	"errors"
	"net/http"
	"strings"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
)

// updateAccountBody is the caller editing their own profile. Role and blood type
// are deliberately not editable here (blood type lives on the donor profile; the
// clinic verifies it in person).
type updateAccountBody struct {
	FullName string `json:"full_name"`
	Email    string `json:"email"`
	Phone    string `json:"phone"`
}

// updateAccount handles PATCH /api/v1/account — change the caller's own name,
// email, and phone. Email/phone uniqueness is enforced among live accounts.
func (h *apiHandler) updateAccount(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	var body updateAccountBody
	if !decodeJSON(w, r, &body) {
		return
	}

	email, ok := validEmail(body.Email)
	if !ok {
		writeError(w, http.StatusBadRequest, "invalid_request", "a valid email is required")
		return
	}
	if strings.TrimSpace(body.FullName) == "" {
		writeError(w, http.StatusBadRequest, "invalid_request", "full_name is required")
		return
	}
	if strings.TrimSpace(body.Phone) == "" {
		writeError(w, http.StatusBadRequest, "invalid_request", "phone is required")
		return
	}

	current, err := h.queries.GetUserByID(r.Context(), id.UserID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "account not found")
			return
		}
		h.serverError(w, "get account", err)
		return
	}

	// Only check uniqueness when the identifier actually changed, so saving an
	// unchanged email/phone doesn't collide with the caller's own row.
	if email != current.Email {
		exists, err := h.queries.EmailExists(r.Context(), email)
		if err != nil {
			h.serverError(w, "check email", err)
			return
		}
		if exists {
			writeError(w, http.StatusConflict, "email_taken", "an account with this email already exists")
			return
		}
	}
	phone := optText(body.Phone)
	if phone.Valid && phone.String != current.Phone.String {
		exists, err := h.queries.PhoneExists(r.Context(), phone)
		if err != nil {
			h.serverError(w, "check phone", err)
			return
		}
		if exists {
			writeError(w, http.StatusConflict, "phone_taken", "an account with this phone already exists")
			return
		}
	}

	updated, err := h.queries.UpdateUserAccount(r.Context(), store.UpdateUserAccountParams{
		Email:    email,
		FullName: strings.TrimSpace(body.FullName),
		Phone:    phone,
		ID:       id.UserID,
	})
	if err != nil {
		h.serverError(w, "update account", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "account.updated", "user", updated.ID, nil)
	writeJSON(w, http.StatusOK, userResponse{
		ID:       updated.ID,
		Email:    updated.Email,
		Role:     string(updated.Role),
		FullName: updated.FullName,
		Phone:    textPtr(updated.Phone),
	})
}

// changePasswordBody carries the current and new passwords.
type changePasswordBody struct {
	CurrentPassword string `json:"current_password"`
	NewPassword     string `json:"new_password"`
}

// changePassword handles POST /api/v1/account/password — verifies the current
// password, then stores an Argon2id hash of the new one.
func (h *apiHandler) changePassword(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	var body changePasswordBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if len(body.NewPassword) < minPasswordLen {
		writeError(w, http.StatusBadRequest, "invalid_request", "password must be at least 8 characters")
		return
	}

	cred, err := h.queries.GetUserCredentials(r.Context(), id.UserID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "account not found")
			return
		}
		h.serverError(w, "get credentials", err)
		return
	}
	if err := auth.VerifyPassword(body.CurrentPassword, cred.PasswordHash); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_credentials", "current password is incorrect")
		return
	}

	hash, err := auth.HashPassword(body.NewPassword)
	if err != nil {
		h.serverError(w, "hash password", err)
		return
	}
	if err := h.queries.UpdateUserPassword(r.Context(), store.UpdateUserPasswordParams{
		PasswordHash: hash,
		ID:           id.UserID,
	}); err != nil {
		h.serverError(w, "update password", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "account.password_changed", "user", id.UserID, nil)
	w.WriteHeader(http.StatusNoContent)
}

// deleteAccount handles DELETE /api/v1/account — soft-deletes the caller's own
// account so its email/phone become reusable. The client clears its session.
func (h *apiHandler) deleteAccount(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	// Soft-delete the account AND drop any clinic membership in one tx, so a staff
	// member who deletes their own account is also removed from the clinic roster
	// (#1) — otherwise the membership row is orphaned and admins can't clean it up.
	err := h.inTx(r.Context(), func(q store.Querier) error {
		if _, e := q.SoftDeleteUser(r.Context(), id.UserID); e != nil {
			return e
		}
		return q.RemoveClinicMembershipsForUser(r.Context(), id.UserID)
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "account not found")
			return
		}
		h.serverError(w, "delete account", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "account.deleted", "user", id.UserID, nil)
	w.WriteHeader(http.StatusNoContent)
}
