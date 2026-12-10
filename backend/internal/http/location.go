package http

import (
	"net/http"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5/pgtype"
)

// locationBody is a donor's current position, read from the browser's
// geolocation API (not picked on a map).
type locationBody struct {
	Latitude  float64 `json:"latitude"`
	Longitude float64 `json:"longitude"`
}

// updateMyLocation handles PUT /api/v1/donor/location. Donors never choose a
// location on a map; the web client reads the browser's geolocation and sends
// it here silently (on login, and whenever permission is first granted). The
// coordinates are private — stored only to compute distance to clinics during
// matching, and never returned to any client.
func (h *apiHandler) updateMyLocation(w http.ResponseWriter, r *http.Request) {
	id, _ := auth.IdentityFromContext(r.Context())
	var body locationBody
	if !decodeJSON(w, r, &body) {
		return
	}
	if body.Latitude < -90 || body.Latitude > 90 ||
		body.Longitude < -180 || body.Longitude > 180 {
		writeError(w, http.StatusBadRequest, "invalid_request", "latitude/longitude out of range")
		return
	}
	err := h.queries.SetDonorLocation(r.Context(), store.SetDonorLocationParams{
		Latitude:  pgtype.Float8{Float64: body.Latitude, Valid: true},
		Longitude: pgtype.Float8{Float64: body.Longitude, Valid: true},
		UserID:    id.UserID,
	})
	if err != nil {
		h.serverError(w, "set donor location", err)
		return
	}
	w.WriteHeader(http.StatusNoContent)
}
