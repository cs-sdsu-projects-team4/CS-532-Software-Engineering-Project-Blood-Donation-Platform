package http

import (
	"errors"
	"net/http"
	"time"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
)

// bookBody is the chosen clinic slot to fill (#11).
type bookBody struct {
	SlotID int64 `json:"slot_id"`
}

// bookAppointment handles POST /api/v1/donor/matches/{id}/appointment (FR-11).
// The donor must have accepted the match first, then picks one of the clinic's
// published open slots. The partial unique index on the slot rejects a race
// double-booking → 409.
func (h *apiHandler) bookAppointment(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	matchID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	var body bookBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if body.SlotID <= 0 {
		writeError(w, http.StatusBadRequest, "invalid_request", "slot_id is required")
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
	if match.Status != store.MatchStatusAccepted {
		writeError(w, http.StatusConflict, "invalid_state", "accept the match before booking an appointment")
		return
	}

	// A donor may hold at most one upcoming appointment (#9).
	hasAppt, err := h.queries.DonorHasScheduledAppointment(r.Context(), id.UserID)
	if err != nil {
		h.serverError(w, "check existing appointment", err)
		return
	}
	if hasAppt {
		writeError(w, http.StatusConflict, "appointment_exists",
			"you already have a booked appointment; cancel it before booking another")
		return
	}

	// The match's request tells us which clinic the slot must belong to.
	req, err := h.queries.GetBloodRequest(r.Context(), match.RequestID)
	if err != nil {
		h.serverError(w, "get request for appointment", err)
		return
	}

	slot, err := h.queries.GetAppointmentSlot(r.Context(), body.SlotID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "slot not found")
			return
		}
		h.serverError(w, "get slot", err)
		return
	}
	if slot.ClinicID != req.ClinicID {
		writeError(w, http.StatusBadRequest, "invalid_request", "that slot is not at this clinic")
		return
	}
	if slot.StartsAt.Time.Before(time.Now()) {
		writeError(w, http.StatusBadRequest, "invalid_request", "that slot is in the past")
		return
	}

	appt, err := h.queries.CreateAppointment(r.Context(), store.CreateAppointmentParams{
		RequestID:   match.RequestID,
		DonorUserID: id.UserID,
		ClinicID:    req.ClinicID,
		ScheduledAt: slot.StartsAt,
		SlotID:      pgtype.Int8{Int64: slot.ID, Valid: true},
	})
	if err != nil {
		if isUniqueViolation(err) {
			writeError(w, http.StatusConflict, "slot_taken", "that slot was just booked by someone else")
			return
		}
		h.serverError(w, "create appointment", err)
		return
	}

	h.logActivity(r.Context(), id.UserID, "appointment.booked", "appointment", appt.ID, nil)
	writeJSON(w, http.StatusCreated, toAppointmentResponse(appt))
}

// listMyAppointments handles GET /api/v1/donor/appointments.
func (h *apiHandler) listMyAppointments(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	limit, offset := parsePagination(r)
	rows, err := h.queries.ListAppointmentsForDonor(r.Context(), store.ListAppointmentsForDonorParams{
		DonorUserID: id.UserID,
		RowLimit:    limit,
		RowOffset:   offset,
	})
	if err != nil {
		h.serverError(w, "list donor appointments", err)
		return
	}
	writeAppointments(w, rows)
}

// cancelMyAppointment handles PATCH /api/v1/donor/appointments/{id} — a donor
// cancels their own slot, freeing it for rebooking.
func (h *apiHandler) cancelMyAppointment(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	apptID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	appt, err := h.queries.GetAppointment(r.Context(), apptID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "appointment not found")
			return
		}
		h.serverError(w, "get appointment", err)
		return
	}
	if appt.DonorUserID != id.UserID {
		writeError(w, http.StatusNotFound, "not_found", "appointment not found")
		return
	}
	updated, err := h.queries.SetAppointmentStatus(r.Context(), store.SetAppointmentStatusParams{
		Status: store.AppointmentStatusCancelled,
		ID:     apptID,
	})
	if err != nil {
		h.serverError(w, "cancel appointment", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "appointment.cancelled", "appointment", updated.ID, nil)
	writeJSON(w, http.StatusOK, toAppointmentResponse(updated))
}

// listClinicAppointments handles GET /api/v1/appointments — all appointments at
// the caller's clinic (clinic staff).
func (h *apiHandler) listClinicAppointments(w http.ResponseWriter, r *http.Request) {
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	limit, offset := parsePagination(r)
	rows, err := h.queries.ListAppointmentsForClinic(r.Context(), store.ListAppointmentsForClinicParams{
		ClinicID:  member.ClinicID,
		RowLimit:  limit,
		RowOffset: offset,
	})
	if err != nil {
		h.serverError(w, "list clinic appointments", err)
		return
	}
	writeAppointments(w, rows)
}

// apptStatusBody is a clinic staff update to an appointment's outcome.
type apptStatusBody struct {
	Status string `json:"status"` // completed, no_show, or cancelled
}

var validApptStatusUpdates = map[string]bool{"completed": true, "no_show": true, "cancelled": true}

// updateClinicAppointment handles PATCH /api/v1/appointments/{id} — clinic staff
// record an appointment's outcome.
func (h *apiHandler) updateClinicAppointment(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	apptID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	var body apptStatusBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if !validApptStatusUpdates[body.Status] {
		writeError(w, http.StatusBadRequest, "invalid_request", "status must be completed, no_show, or cancelled")
		return
	}

	appt, err := h.queries.GetAppointment(r.Context(), apptID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "appointment not found")
			return
		}
		h.serverError(w, "get appointment", err)
		return
	}
	if appt.ClinicID != member.ClinicID {
		writeError(w, http.StatusNotFound, "not_found", "appointment not found")
		return
	}

	updated, err := h.queries.SetAppointmentStatus(r.Context(), store.SetAppointmentStatusParams{
		Status: store.AppointmentStatus(body.Status),
		ID:     apptID,
	})
	if err != nil {
		h.serverError(w, "update appointment", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "appointment."+body.Status, "appointment", updated.ID, nil)
	writeJSON(w, http.StatusOK, toAppointmentResponse(updated))
}

// --- response shapes & helpers ---

type appointmentResponse struct {
	ID          int64  `json:"id"`
	RequestID   int64  `json:"request_id"`
	DonorUserID int64  `json:"donor_user_id"`
	ClinicID    int64  `json:"clinic_id"`
	ScheduledAt string `json:"scheduled_at"`
	Status      string `json:"status"`
	CreatedAt   string `json:"created_at"`
	UpdatedAt   string `json:"updated_at"`
}

func toAppointmentResponse(a store.Appointment) appointmentResponse {
	return appointmentResponse{
		ID:          a.ID,
		RequestID:   a.RequestID,
		DonorUserID: a.DonorUserID,
		ClinicID:    a.ClinicID,
		ScheduledAt: tsString(a.ScheduledAt),
		Status:      string(a.Status),
		CreatedAt:   tsString(a.CreatedAt),
		UpdatedAt:   tsString(a.UpdatedAt),
	}
}

func writeAppointments(w http.ResponseWriter, rows []store.Appointment) {
	out := make([]appointmentResponse, 0, len(rows))
	for _, a := range rows {
		out = append(out, toAppointmentResponse(a))
	}
	writeJSON(w, http.StatusOK, out)
}

// isUniqueViolation reports whether err is a Postgres unique-constraint violation
// (SQLSTATE 23505) — used to turn a no-double-booking conflict into a 409.
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
