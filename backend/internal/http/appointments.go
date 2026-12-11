package http

import (
	"context"
	"errors"
	"net/http"
	"time"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
)

// bookBody carries whichever the clinic's booking mode needs: a slot_id (slots
// mode) or a scheduled_at (anytime/recurring modes).
type bookBody struct {
	SlotID      int64  `json:"slot_id"`
	ScheduledAt string `json:"scheduled_at"` // RFC3339
}

// bookAppointment handles POST /api/v1/donor/matches/{id}/appointment (FR-11).
// The donor must have accepted the match first; what they send depends on the
// clinic's booking mode (#3): a slot, a free time, or a time within open hours.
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
	// Booking is the accept step (#3): a donor can book straight from a 'notified'
	// match and we mark it accepted below, in the same transaction. Only a
	// declined or expired match can't be booked.
	if match.Status != store.MatchStatusNotified && match.Status != store.MatchStatusAccepted {
		writeError(w, http.StatusConflict, "invalid_state", "this match can no longer be booked")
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

	// What the donor must supply depends on the clinic's booking mode (#3).
	mode, err := h.queries.GetClinicBookingMode(r.Context(), req.ClinicID)
	if err != nil {
		h.serverError(w, "get booking mode", err)
		return
	}

	var scheduledAt pgtype.Timestamptz
	var slotID pgtype.Int8

	switch mode {
	case store.BookingModeSlots:
		if body.SlotID <= 0 {
			writeError(w, http.StatusBadRequest, "invalid_request", "slot_id is required")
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
		scheduledAt = slot.StartsAt
		slotID = pgtype.Int8{Int64: slot.ID, Valid: true}

	default: // anytime and recurring both supply a free scheduled_at
		at, ok := parseOptionalTime(w, &body.ScheduledAt)
		if !ok {
			return
		}
		if !at.Valid {
			writeError(w, http.StatusBadRequest, "invalid_request", "scheduled_at is required")
			return
		}
		if at.Time.Before(time.Now()) {
			writeError(w, http.StatusBadRequest, "invalid_request", "scheduled_at must be in the future")
			return
		}
		if mode == store.BookingModeRecurring {
			hours, err := h.queries.ListClinicHours(r.Context(), req.ClinicID)
			if err != nil {
				h.serverError(w, "list clinic hours", err)
				return
			}
			if !withinClinicHours(hours, at.Time) {
				writeError(w, http.StatusBadRequest, "outside_hours",
					"that time is outside the clinic's open hours")
				return
			}
		}
		scheduledAt = at
	}

	// The appointment can't be scheduled after the clinic needs the blood (#1) —
	// a donation past needed_by is useless to the request.
	if req.NeededBy.Valid && scheduledAt.Valid && scheduledAt.Time.After(req.NeededBy.Time) {
		writeError(w, http.StatusBadRequest, "invalid_request",
			"that time is after the request's needed-by time")
		return
	}

	// Create the appointment and accept the match atomically, so booking is the
	// single accept-and-reserve step (#3).
	var appt store.Appointment
	err = h.inTx(r.Context(), func(q store.Querier) error {
		created, e := q.CreateAppointment(r.Context(), store.CreateAppointmentParams{
			RequestID:   match.RequestID,
			DonorUserID: id.UserID,
			ClinicID:    req.ClinicID,
			ScheduledAt: scheduledAt,
			SlotID:      slotID,
		})
		if e != nil {
			return e
		}
		appt = created
		_, e = q.MarkMatchAccepted(r.Context(), store.MarkMatchAcceptedParams{
			ID:          matchID,
			DonorUserID: id.UserID,
		})
		return e
	})
	if err != nil {
		if isUniqueViolation(err) {
			writeError(w, http.StatusConflict, "slot_taken", "that time was just booked by someone else")
			return
		}
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusConflict, "invalid_state", "this match can no longer be booked")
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

// getMyAppointment handles GET /api/v1/donor/appointments/{id} — a donor's own
// appointment with the clinic context they need to attend (name, address, map
// coordinates for directions).
func (h *apiHandler) getMyAppointment(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	apptID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	row, err := h.queries.GetDonorAppointmentDetail(r.Context(), apptID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "appointment not found")
			return
		}
		h.serverError(w, "get appointment detail", err)
		return
	}
	if row.DonorUserID != id.UserID {
		writeError(w, http.StatusNotFound, "not_found", "appointment not found")
		return
	}
	writeJSON(w, http.StatusOK, donorAppointmentDetailResponse{
		ID:              row.ID,
		RequestID:       row.RequestID,
		ClinicID:        row.ClinicID,
		ScheduledAt:     tsString(row.ScheduledAt),
		Status:          string(row.Status),
		CreatedAt:       tsString(row.CreatedAt),
		UpdatedAt:       tsString(row.UpdatedAt),
		CompletedAt:     tsPtr(row.CompletedAt),
		ClinicName:      row.ClinicName,
		ClinicAddress:   textPtr(row.ClinicAddress),
		ClinicLatitude:  floatPtr(row.ClinicLatitude),
		ClinicLongitude: floatPtr(row.ClinicLongitude),
		RequestNotes:    textPtr(row.RequestNotes),
	})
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
	if appt.Status != store.AppointmentStatusScheduled {
		writeError(w, http.StatusConflict, "invalid_state", "only a scheduled appointment can be cancelled")
		return
	}
	updated, err := h.cancelAppointment(r.Context(), appt)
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

	var updated store.Appointment
	switch body.Status {
	case string(store.AppointmentStatusCancelled):
		// Cancelling frees the slot and returns the donor's match to 'notified' so
		// the roster stays accurate (#2) — shared with the donor-side cancel path.
		updated, err = h.cancelAppointment(r.Context(), appt)
	case string(store.AppointmentStatusCompleted):
		// Completing the appointment IS recording the donation (#2): in one tx we
		// mark it completed, stamp the donor's last_donation_date (which starts the
		// 56-day cooldown enforced by matching), and fulfil the linked request if it
		// is still open. This keeps the appointment "Completed" and request
		// "Fulfilled" states in lockstep instead of two disconnected buttons.
		updated, err = h.completeAppointment(r.Context(), appt)
	default:
		updated, err = h.queries.SetAppointmentStatus(r.Context(), store.SetAppointmentStatusParams{
			Status: store.AppointmentStatus(body.Status),
			ID:     apptID,
		})
	}
	if err != nil {
		h.serverError(w, "update appointment", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "appointment."+body.Status, "appointment", updated.ID, nil)
	writeJSON(w, http.StatusOK, toAppointmentResponse(updated))
}

// cancelAppointment marks an appointment cancelled and, in the same transaction,
// returns the donor's match to 'notified'. Cancelling frees the slot (it leaves
// the status='scheduled' partial unique index) so the time can be rebooked, and
// resetting the match keeps the clinic's roster from showing a donor who backed
// out as still committed (#2).
func (h *apiHandler) cancelAppointment(ctx context.Context, appt store.Appointment) (store.Appointment, error) {
	var updated store.Appointment
	err := h.inTx(ctx, func(q store.Querier) error {
		u, e := q.SetAppointmentStatus(ctx, store.SetAppointmentStatusParams{
			Status: store.AppointmentStatusCancelled,
			ID:     appt.ID,
		})
		if e != nil {
			return e
		}
		updated = u
		return q.ResetMatchForRebooking(ctx, store.ResetMatchForRebookingParams{
			RequestID:   appt.RequestID,
			DonorUserID: appt.DonorUserID,
		})
	})
	return updated, err
}

// completeAppointment marks an appointment completed and, in the same
// transaction, records the donation on the donor's profile and fulfils the
// linked request if it is still approved (#2). The donation date drives the
// 56-day cooldown (MinDonationIntervalDays) enforced by the matching pipeline.
func (h *apiHandler) completeAppointment(ctx context.Context, appt store.Appointment) (store.Appointment, error) {
	var updated store.Appointment
	err := h.inTx(ctx, func(q store.Querier) error {
		u, e := q.MarkAppointmentCompleted(ctx, appt.ID)
		if e != nil {
			return e
		}
		updated = u

		// Record the donation as of now — the moment staff confirm it completed —
		// which is the true donation time, not the originally scheduled slot (#2).
		if e = q.SetDonorLastDonation(ctx, store.SetDonorLastDonationParams{
			UserID:           appt.DonorUserID,
			LastDonationDate: pgtype.Date{Time: time.Now(), Valid: true},
		}); e != nil {
			return e
		}

		// Fulfil the request the donation satisfied, but only from 'approved' so we
		// never override a cancelled/already-fulfilled request.
		req, e := q.GetBloodRequest(ctx, appt.RequestID)
		if e != nil {
			return e
		}
		if req.Status == store.RequestStatusApproved {
			if _, e = q.SetBloodRequestStatus(ctx, store.SetBloodRequestStatusParams{
				Status: store.RequestStatusFulfilled,
				ID:     appt.RequestID,
			}); e != nil {
				return e
			}
		}
		return nil
	})
	return updated, err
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

// donorAppointmentDetailResponse carries the clinic context a donor needs to
// attend their appointment. The donor's own location is never part of this.
type donorAppointmentDetailResponse struct {
	ID              int64    `json:"id"`
	RequestID       int64    `json:"request_id"`
	ClinicID        int64    `json:"clinic_id"`
	ScheduledAt     string   `json:"scheduled_at"`
	Status          string   `json:"status"`
	CreatedAt       string   `json:"created_at"`
	UpdatedAt       string   `json:"updated_at"`
	CompletedAt     *string  `json:"completed_at"`
	ClinicName      string   `json:"clinic_name"`
	ClinicAddress   *string  `json:"clinic_address"`
	ClinicLatitude  *float64 `json:"clinic_latitude"`
	ClinicLongitude *float64 `json:"clinic_longitude"`
	RequestNotes    *string  `json:"request_notes"`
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

// withinClinicHours reports whether at falls inside the clinic's open hours for
// its weekday. Compared in the server's local time — adequate for the single-
// timezone course prototype (proper per-clinic timezones are future work).
func withinClinicHours(hours []store.ClinicHour, at time.Time) bool {
	local := at.Local()
	wd := int16(local.Weekday()) // time.Weekday: Sunday=0 .. Saturday=6
	minute := int32(local.Hour()*60 + local.Minute())
	for _, h := range hours {
		if h.Weekday == wd && minute >= h.OpensMinute && minute < h.ClosesMinute {
			return true
		}
	}
	return false
}

// isUniqueViolation reports whether err is a Postgres unique-constraint violation
// (SQLSTATE 23505) — used to turn a no-double-booking conflict into a 409.
func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}
