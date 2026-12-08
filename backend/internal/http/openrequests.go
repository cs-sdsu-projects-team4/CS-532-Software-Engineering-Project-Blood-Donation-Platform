package http

import (
	"errors"
	"net/http"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/domain"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
)

// openRequestResponse is an approved request a donor is eligible for but hasn't
// been matched to yet (#10).
type openRequestResponse struct {
	RequestID  int64    `json:"request_id"`
	BloodType  string   `json:"blood_type"`
	Urgency    string   `json:"urgency"`
	NeededBy   *string  `json:"needed_by"`
	ClinicID   int64    `json:"clinic_id"`
	ClinicName string   `json:"clinic_name"`
	DistanceM  *float64 `json:"distance_m"`
}

// listOpenRequests handles GET /api/v1/donor/open-requests — approved requests
// the donor is eligible for (compatibility applied in Go) but not yet matched to,
// so a donor who registered after approval can still find open opportunities.
func (h *apiHandler) listOpenRequests(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	rows, err := h.queries.ListOpenRequestsForDonor(r.Context(), id.UserID)
	if err != nil {
		h.serverError(w, "list open requests", err)
		return
	}
	out := make([]openRequestResponse, 0, len(rows))
	for _, row := range rows {
		// Blood compatibility stays in the Go domain matrix.
		if !domain.IsCompatible(domain.BloodType(row.DonorBloodType), domain.BloodType(row.BloodType)) {
			continue
		}
		dist := row.DistanceM
		out = append(out, openRequestResponse{
			RequestID:  row.ID,
			BloodType:  row.BloodType,
			Urgency:    row.Urgency,
			NeededBy:   tsPtr(row.NeededBy),
			ClinicID:   row.ClinicID,
			ClinicName: row.ClinicName,
			DistanceM:  &dist,
		})
	}
	writeJSON(w, http.StatusOK, out)
}

// respondOpenRequest handles POST /api/v1/donor/open-requests/{id}/respond — the
// donor accepts or declines an open request, which records a match in that state
// (an accept then flows into the normal book-a-slot path).
func (h *apiHandler) respondOpenRequest(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	reqID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	var body respondBody
	if !decodeJSON(w, r, &body) {
		return
	}
	var status store.MatchStatus
	switch body.Decision {
	case "accept":
		status = store.MatchStatusAccepted
	case "decline":
		status = store.MatchStatusDeclined
	default:
		writeError(w, http.StatusBadRequest, "invalid_request", "decision must be accept or decline")
		return
	}

	req, err := h.queries.GetBloodRequest(r.Context(), reqID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "request not found")
			return
		}
		h.serverError(w, "get request", err)
		return
	}
	profile, err := h.queries.GetDonorProfile(r.Context(), id.UserID)
	if err != nil {
		h.serverError(w, "get donor profile", err)
		return
	}
	if !domain.IsCompatible(domain.BloodType(profile.BloodType), domain.BloodType(req.BloodType)) {
		writeError(w, http.StatusConflict, "not_eligible", "your blood type is not compatible with this request")
		return
	}

	match, err := h.queries.CreateDonorMatchResponse(r.Context(), store.CreateDonorMatchResponseParams{
		Status:      status,
		DonorUserID: id.UserID,
		RequestID:   reqID,
	})
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusConflict, "not_eligible",
				"you're not eligible for this request, or you've already responded")
			return
		}
		h.serverError(w, "respond to open request", err)
		return
	}
	h.logActivity(r.Context(), id.UserID, "match.open_"+body.Decision, "blood_request", reqID, nil)
	writeJSON(w, http.StatusOK, map[string]any{"match_id": match.ID, "status": string(match.Status)})
}
