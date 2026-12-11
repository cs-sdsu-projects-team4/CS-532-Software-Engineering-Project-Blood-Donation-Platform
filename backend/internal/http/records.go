package http

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/domain"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
)

// --- donor-facing records ---

type donationSummary struct {
	ID          int64   `json:"id"`
	RequestID   int64   `json:"request_id"`
	ClinicID    int64   `json:"clinic_id"`
	ClinicName  string  `json:"clinic_name"`
	ScheduledAt string  `json:"scheduled_at"`
	CompletedAt *string `json:"completed_at"`
}

// listMyDonations handles GET /api/v1/donor/donations — the donor's own donation
// history (completed appointments), newest first.
func (h *apiHandler) listMyDonations(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	limit, offset := parsePagination(r)
	rows, err := h.queries.ListDonorDonations(r.Context(), store.ListDonorDonationsParams{
		DonorUserID: id.UserID,
		RowLimit:    limit,
		RowOffset:   offset,
	})
	if err != nil {
		h.serverError(w, "list donor donations", err)
		return
	}
	out := make([]donationSummary, 0, len(rows))
	for _, d := range rows {
		out = append(out, donationSummary{
			ID:          d.ID,
			RequestID:   d.RequestID,
			ClinicID:    d.ClinicID,
			ClinicName:  d.ClinicName,
			ScheduledAt: tsString(d.ScheduledAt),
			CompletedAt: tsPtr(d.CompletedAt),
		})
	}
	writeJSON(w, http.StatusOK, out)
}

type donorDonationDetail struct {
	ID              int64    `json:"id"`
	RequestID       int64    `json:"request_id"`
	ClinicID        int64    `json:"clinic_id"`
	ClinicName      string   `json:"clinic_name"`
	ClinicAddress   *string  `json:"clinic_address"`
	ClinicLatitude  *float64 `json:"clinic_latitude"`
	ClinicLongitude *float64 `json:"clinic_longitude"`
	ScheduledAt     string   `json:"scheduled_at"`
	CompletedAt     *string  `json:"completed_at"`
	RequestNotes    *string  `json:"request_notes"`
}

// getMyDonation handles GET /api/v1/donor/donations/{id} — one of the donor's
// donations with the clinic context (name, address, map) and the clinic's
// optional comment on the request.
func (h *apiHandler) getMyDonation(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	donationID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	row, err := h.queries.GetDonorDonationDetail(r.Context(), donationID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "donation not found")
			return
		}
		h.serverError(w, "get donor donation", err)
		return
	}
	if row.DonorUserID != id.UserID {
		writeError(w, http.StatusNotFound, "not_found", "donation not found")
		return
	}
	writeJSON(w, http.StatusOK, donorDonationDetail{
		ID:              row.ID,
		RequestID:       row.RequestID,
		ClinicID:        row.ClinicID,
		ClinicName:      row.ClinicName,
		ClinicAddress:   textPtr(row.ClinicAddress),
		ClinicLatitude:  floatPtr(row.ClinicLatitude),
		ClinicLongitude: floatPtr(row.ClinicLongitude),
		ScheduledAt:     tsString(row.ScheduledAt),
		CompletedAt:     tsPtr(row.CompletedAt),
		RequestNotes:    textPtr(row.RequestNotes),
	})
}

// --- clinic-facing records ---

type clinicDonationSummary struct {
	ID             int64   `json:"id"`
	RequestID      int64   `json:"request_id"`
	DonorUserID    int64   `json:"donor_user_id"`
	DonorName      string  `json:"donor_name"`
	DonorBloodType *string `json:"donor_blood_type"`
	ScheduledAt    string  `json:"scheduled_at"`
	CompletedAt    *string `json:"completed_at"`
}

// listClinicDonations handles GET /api/v1/donations — donations the caller's
// clinic has received, newest first.
func (h *apiHandler) listClinicDonations(w http.ResponseWriter, r *http.Request) {
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	limit, offset := parsePagination(r)
	rows, err := h.queries.ListClinicDonations(r.Context(), store.ListClinicDonationsParams{
		ClinicID:  member.ClinicID,
		RowLimit:  limit,
		RowOffset: offset,
	})
	if err != nil {
		h.serverError(w, "list clinic donations", err)
		return
	}
	out := make([]clinicDonationSummary, 0, len(rows))
	for _, d := range rows {
		out = append(out, clinicDonationSummary{
			ID:             d.ID,
			RequestID:      d.RequestID,
			DonorUserID:    d.DonorUserID,
			DonorName:      d.DonorName,
			DonorBloodType: textPtr(d.DonorBloodType),
			ScheduledAt:    tsString(d.ScheduledAt),
			CompletedAt:    tsPtr(d.CompletedAt),
		})
	}
	writeJSON(w, http.StatusOK, out)
}

// screeningAnswer is one questionnaire item with the donor's recorded answer.
type screeningAnswer struct {
	ID      string `json:"id"`
	Prompt  string `json:"prompt"`
	Answer  bool   `json:"answer"`
	Flagged bool   `json:"flagged"`
}

type screeningSummary struct {
	SubmittedAt string            `json:"submitted_at"`
	HasFlags    bool              `json:"has_flags"`
	Answers     []screeningAnswer `json:"answers"`
}

type clinicDonationDetail struct {
	ID             int64             `json:"id"`
	RequestID      int64             `json:"request_id"`
	ClinicID       int64             `json:"clinic_id"`
	DonorUserID    int64             `json:"donor_user_id"`
	DonorName      string            `json:"donor_name"`
	DonorEmail     string            `json:"donor_email"`
	DonorPhone     *string           `json:"donor_phone"`
	DonorBloodType *string           `json:"donor_blood_type"`
	ScheduledAt    string            `json:"scheduled_at"`
	CompletedAt    *string           `json:"completed_at"`
	RequestNotes   *string           `json:"request_notes"`
	Screening      *screeningSummary `json:"screening"`
}

// getClinicDonation handles GET /api/v1/donations/{id} — one donation the caller's
// clinic received, with the donor's contact, blood type, times, and the screening
// survey they filled. Note: the donor's location is deliberately never exposed.
func (h *apiHandler) getClinicDonation(w http.ResponseWriter, r *http.Request) {
	member, ok := h.callerMembership(w, r)
	if !ok {
		return
	}
	donationID, ok := parseIDParam(w, r, "id")
	if !ok {
		return
	}
	row, err := h.queries.GetClinicDonationDetail(r.Context(), donationID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "not_found", "donation not found")
			return
		}
		h.serverError(w, "get clinic donation", err)
		return
	}
	if row.ClinicID != member.ClinicID {
		writeError(w, http.StatusNotFound, "not_found", "donation not found")
		return
	}

	resp := clinicDonationDetail{
		ID:             row.ID,
		RequestID:      row.RequestID,
		ClinicID:       row.ClinicID,
		DonorUserID:    row.DonorUserID,
		DonorName:      row.DonorName,
		DonorEmail:     row.DonorEmail,
		DonorPhone:     textPtr(row.DonorPhone),
		DonorBloodType: textPtr(row.DonorBloodType),
		ScheduledAt:    tsString(row.ScheduledAt),
		CompletedAt:    tsPtr(row.CompletedAt),
		RequestNotes:   textPtr(row.RequestNotes),
		Screening:      h.donorScreeningSummary(r, row.DonorUserID),
	}
	writeJSON(w, http.StatusOK, resp)
}

// donorScreeningSummary returns the donor's latest screening as a prompt+answer
// list, or nil if they never submitted one. Best-effort: a read error degrades to
// nil rather than failing the whole donation view.
func (h *apiHandler) donorScreeningSummary(r *http.Request, donorUserID int64) *screeningSummary {
	sr, err := h.queries.GetLatestScreeningResponse(r.Context(), donorUserID)
	if err != nil {
		return nil
	}
	answers := map[string]bool{}
	_ = json.Unmarshal(sr.Answers, &answers)

	items := make([]screeningAnswer, 0)
	for _, q := range domain.Questionnaire() {
		a := answers[q.ID]
		items = append(items, screeningAnswer{
			ID:      q.ID,
			Prompt:  q.Prompt,
			Answer:  a,
			Flagged: a == q.FlagAnswer && q.FlagAnswer,
		})
	}
	return &screeningSummary{
		SubmittedAt: tsString(sr.SubmittedAt),
		HasFlags:    sr.HasFlags,
		Answers:     items,
	}
}

// listDonorDonationHistory handles GET /api/v1/donations/donor/{userId} — every
// completed donation a donor has made (across clinics), so staff have unified
// context on that donor. Clinic staff only.
func (h *apiHandler) listDonorDonationHistory(w http.ResponseWriter, r *http.Request) {
	if _, ok := h.callerMembership(w, r); !ok {
		return
	}
	donorID, ok := parseIDParam(w, r, "userId")
	if !ok {
		return
	}
	limit, offset := parsePagination(r)
	rows, err := h.queries.ListDonationsByDonor(r.Context(), store.ListDonationsByDonorParams{
		DonorUserID: donorID,
		RowLimit:    limit,
		RowOffset:   offset,
	})
	if err != nil {
		h.serverError(w, "list donor donation history", err)
		return
	}
	out := make([]donationSummary, 0, len(rows))
	for _, d := range rows {
		out = append(out, donationSummary{
			ID:          d.ID,
			ClinicID:    d.ClinicID,
			ClinicName:  d.ClinicName,
			ScheduledAt: tsString(d.ScheduledAt),
			CompletedAt: tsPtr(d.CompletedAt),
		})
	}
	writeJSON(w, http.StatusOK, out)
}
