package http

import (
	"errors"
	"net/http"
	"time"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
)

// slotResponse is a published appointment slot. Booked is always false for the
// donor-facing open-slots list.
type slotResponse struct {
	ID        int64  `json:"id"`
	ClinicID  int64  `json:"clinic_id"`
	StartsAt  string `json:"starts_at"`
	Booked    bool   `json:"booked"`
	CreatedAt string `json:"created_at"`
}

// createSlotBody is a clinic publishing a new bookable time.
type createSlotBody struct {
	StartsAt string `json:"starts_at"` // RFC3339
}

// createClinicSlot handles POST /api/v1/slots (clinic staff) — publish a slot at
// the caller's clinic.
func (h *apiHandler) createClinicSlot(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.IdentityFromContext(r.Context())
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	var body createSlotBody
	if !decodeJSON(w, r, &body) {
		return
	}
	startsAt, ok := parseOptionalTime(w, &body.StartsAt)
	if !ok {
		return
	}
	if !startsAt.Valid {
		writeError(w, http.StatusBadRequest, "invalid_request", "starts_at is required")
		return
	}
	if startsAt.Time.Before(time.Now()) {
		writeError(w, http.StatusBadRequest, "invalid_request", "starts_at must be in the future")
		return
	}

	slot, err := h.queries.CreateAppointmentSlot(r.Context(), store.CreateAppointmentSlotParams{
		ClinicID: member.ClinicID,
		StartsAt: startsAt,
	})
	if err != nil {
		h.serverError(w, "create slot", err)
		return
	}
	h.logActivity(r.Context(), actor.UserID, "slot.created", "clinic", member.ClinicID, nil)
	writeJSON(w, http.StatusCreated, slotResponse{
		ID: slot.ID, ClinicID: slot.ClinicID,
		StartsAt: tsString(slot.StartsAt), CreatedAt: tsString(slot.CreatedAt),
	})
}

// listClinicSlots handles GET /api/v1/slots (clinic staff) — the clinic's slots
// with whether each is currently booked.
func (h *apiHandler) listClinicSlots(w http.ResponseWriter, r *http.Request) {
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	rows, err := h.queries.ListClinicSlots(r.Context(), member.ClinicID)
	if err != nil {
		h.serverError(w, "list clinic slots", err)
		return
	}
	out := make([]slotResponse, 0, len(rows))
	for _, s := range rows {
		out = append(out, slotResponse{
			ID: s.ID, ClinicID: s.ClinicID, StartsAt: tsString(s.StartsAt),
			Booked: s.Booked, CreatedAt: tsString(s.CreatedAt),
		})
	}
	writeJSON(w, http.StatusOK, out)
}

// deleteClinicSlot handles DELETE /api/v1/slots/{id} (clinic staff) — remove a
// slot the clinic owns, unless it already holds a booking.
func (h *apiHandler) deleteClinicSlot(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.IdentityFromContext(r.Context())
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	slotID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	if _, err := h.queries.DeleteAppointmentSlot(r.Context(), store.DeleteAppointmentSlotParams{
		ID:       slotID,
		ClinicID: member.ClinicID,
	}); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusConflict, "slot_unavailable",
				"slot not found, not yours, or already booked")
			return
		}
		h.serverError(w, "delete slot", err)
		return
	}
	h.logActivity(r.Context(), actor.UserID, "slot.deleted", "clinic", member.ClinicID, nil)
	w.WriteHeader(http.StatusNoContent)
}

// listMatchSlots handles GET /api/v1/donor/matches/{id}/appointment-slots — the
// open slots at the clinic for one of the caller's matches, so the donor can
// pick a time to book.
func (h *apiHandler) listMatchSlots(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	matchID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	match, err := h.queries.GetDonorMatch(r.Context(), matchID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "match not found")
			return
		}
		h.serverError(w, "get donor match", err)
		return
	}
	if match.DonorUserID != id.UserID {
		writeError(w, http.StatusNotFound, "not_found", "match not found")
		return
	}
	req, err := h.queries.GetBloodRequest(r.Context(), match.RequestID)
	if err != nil {
		h.serverError(w, "get request", err)
		return
	}
	rows, err := h.queries.ListOpenSlotsForClinic(r.Context(), req.ClinicID)
	if err != nil {
		h.serverError(w, "list open slots", err)
		return
	}
	out := make([]slotResponse, 0, len(rows))
	for _, s := range rows {
		out = append(out, slotResponse{
			ID: s.ID, ClinicID: s.ClinicID, StartsAt: tsString(s.StartsAt),
			CreatedAt: tsString(s.CreatedAt),
		})
	}
	writeJSON(w, http.StatusOK, out)
}
