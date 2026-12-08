package http

import (
	"errors"
	"net/http"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
)

var validBookingModes = map[string]bool{"slots": true, "recurring": true, "anytime": true}

// hourDTO is one weekday's open window (minutes from midnight, 0=Sunday).
type hourDTO struct {
	Weekday      int32 `json:"weekday"`
	OpensMinute  int32 `json:"opens_minute"`
	ClosesMinute int32 `json:"closes_minute"`
}

type availabilityResponse struct {
	Mode  string    `json:"mode"`
	Hours []hourDTO `json:"hours"`
}

// getClinicAvailability handles GET /api/v1/clinic/availability (clinic staff).
func (h *apiHandler) getClinicAvailability(w http.ResponseWriter, r *http.Request) {
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	h.writeAvailability(w, r, member.ClinicID)
}

// availabilityBody sets the clinic's booking mode and (for recurring) its hours.
type availabilityBody struct {
	Mode  string    `json:"mode"`
	Hours []hourDTO `json:"hours"`
}

// putClinicAvailability handles PUT /api/v1/clinic/availability (clinic staff) —
// choose the booking mode and, for recurring, the weekly open hours.
func (h *apiHandler) putClinicAvailability(w http.ResponseWriter, r *http.Request) {
	actor, _ := auth.IdentityFromContext(r.Context())
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	var body availabilityBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if !validBookingModes[body.Mode] {
		writeError(w, http.StatusBadRequest, "invalid_request", "mode must be slots, recurring, or anytime")
		return
	}
	for _, hr := range body.Hours {
		if hr.Weekday < 0 || hr.Weekday > 6 ||
			hr.OpensMinute < 0 || hr.ClosesMinute > 1440 || hr.OpensMinute >= hr.ClosesMinute {
			writeError(w, http.StatusBadRequest, "invalid_request", "invalid open hours")
			return
		}
	}

	err := h.inTx(r.Context(), func(q store.Querier) error {
		if e := q.SetClinicBookingMode(r.Context(), store.SetClinicBookingModeParams{
			BookingMode: store.BookingMode(body.Mode),
			ID:          member.ClinicID,
		}); e != nil {
			return e
		}
		if e := q.DeleteClinicHours(r.Context(), member.ClinicID); e != nil {
			return e
		}
		// Hours only matter for recurring mode, but we store whatever was sent.
		for _, hr := range body.Hours {
			if _, e := q.InsertClinicHours(r.Context(), store.InsertClinicHoursParams{
				ClinicID:     member.ClinicID,
				Weekday:      int16(hr.Weekday),
				OpensMinute:  hr.OpensMinute,
				ClosesMinute: hr.ClosesMinute,
			}); e != nil {
				return e
			}
		}
		return nil
	})
	if err != nil {
		h.serverError(w, "set availability", err)
		return
	}
	h.logActivity(r.Context(), actor.UserID, "clinic.availability_updated", "clinic", member.ClinicID, nil)
	h.writeAvailability(w, r, member.ClinicID)
}

// writeAvailability reads and writes a clinic's current mode + hours.
func (h *apiHandler) writeAvailability(w http.ResponseWriter, r *http.Request, clinicID int64) {
	mode, err := h.queries.GetClinicBookingMode(r.Context(), clinicID)
	if err != nil {
		h.serverError(w, "get booking mode", err)
		return
	}
	rows, err := h.queries.ListClinicHours(r.Context(), clinicID)
	if err != nil {
		h.serverError(w, "list clinic hours", err)
		return
	}
	writeJSON(w, http.StatusOK, availabilityResponse{
		Mode:  string(mode),
		Hours: toHourDTOs(rows),
	})
}

func toHourDTOs(rows []store.ClinicHour) []hourDTO {
	out := make([]hourDTO, 0, len(rows))
	for _, h := range rows {
		out = append(out, hourDTO{
			Weekday: int32(h.Weekday), OpensMinute: h.OpensMinute, ClosesMinute: h.ClosesMinute,
		})
	}
	return out
}

// bookingOptionsResponse tells the donor UI how to collect a booking time.
type bookingOptionsResponse struct {
	Mode  string         `json:"mode"`
	Slots []slotResponse `json:"slots"`
	Hours []hourDTO      `json:"hours"`
}

// matchBookingOptions handles GET /api/v1/donor/matches/{id}/booking-options —
// the clinic's booking mode plus whatever the donor needs to pick a time.
func (h *apiHandler) matchBookingOptions(w http.ResponseWriter, r *http.Request) {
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
	mode, err := h.queries.GetClinicBookingMode(r.Context(), req.ClinicID)
	if err != nil {
		h.serverError(w, "get booking mode", err)
		return
	}

	out := bookingOptionsResponse{Mode: string(mode), Slots: []slotResponse{}, Hours: []hourDTO{}}
	switch mode {
	case store.BookingModeSlots:
		slots, err := h.queries.ListOpenSlotsForClinic(r.Context(), req.ClinicID)
		if err != nil {
			h.serverError(w, "list open slots", err)
			return
		}
		for _, s := range slots {
			out.Slots = append(out.Slots, slotResponse{
				ID: s.ID, ClinicID: s.ClinicID, StartsAt: tsString(s.StartsAt), CreatedAt: tsString(s.CreatedAt),
			})
		}
	case store.BookingModeRecurring:
		rows, err := h.queries.ListClinicHours(r.Context(), req.ClinicID)
		if err != nil {
			h.serverError(w, "list clinic hours", err)
			return
		}
		out.Hours = toHourDTOs(rows)
	}
	writeJSON(w, http.StatusOK, out)
}
