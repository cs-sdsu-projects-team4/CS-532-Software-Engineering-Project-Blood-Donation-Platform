package http

import (
	"context"

	"github.com/blood-donation/backend/internal/email"
	"github.com/blood-donation/backend/internal/store"
)

// emailMatchedDonors emails every donor matched to an approved request — i.e.
// only donors the matching pipeline found applicable (blood-compatible, in
// radius, eligible, unflagged). Best-effort: a send failure is logged, never
// failing the approval. A nil mailer (tests) is a no-op.
func (h *apiHandler) emailMatchedDonors(ctx context.Context, requestID, clinicID int64, bloodType string) {
	if h.mailer == nil {
		return
	}
	clinicName := "a nearby clinic"
	if c, err := h.queries.GetClinic(ctx, clinicID); err == nil {
		clinicName = c.Name
	}
	rows, err := h.queries.ListMatchesForRequest(ctx, store.ListMatchesForRequestParams{
		RequestID: requestID,
		RowLimit:  500,
		RowOffset: 0,
	})
	if err != nil {
		h.logger.Error("email: list matched donors", "request", requestID, "err", err)
		return
	}
	appURL := h.appBaseURL + "/donor/matches"
	for _, m := range rows {
		msg := email.MatchNotification(bloodType, clinicName, appURL)
		msg.To = m.Email
		if err := h.mailer.Send(ctx, msg); err != nil {
			h.logger.Error("email: notify matched donor", "donor", m.DonorUserID, "err", err)
		}
	}
}
