package http

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"

	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5/pgtype"
)

func TestDonationRecords(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()

	// A completed donation by donor 1 at clinic 100, with a clinic comment on it.
	e.fake.requests[30] = store.GetBloodRequestRow{
		ID: 30, ClinicID: 100, Status: store.RequestStatusFulfilled,
		Notes: pgtype.Text{String: "Please arrive 10 minutes early", Valid: true},
	}
	e.fake.appointments[40] = store.Appointment{
		ID: 40, RequestID: 30, DonorUserID: 1, ClinicID: 100,
		ScheduledAt: pgtype.Timestamptz{Time: time.Now().Add(-48 * time.Hour), Valid: true},
		CompletedAt: pgtype.Timestamptz{Time: time.Now().Add(-47 * time.Hour), Valid: true},
		Status:      store.AppointmentStatusCompleted,
	}
	ans, _ := json.Marshal(map[string]bool{"age_18_or_older": true})
	e.fake.screenings[1] = []store.ScreeningResponse{{
		ID: 1, DonorUserID: 1, Answers: ans, HasFlags: false,
		SubmittedAt: pgtype.Timestamptz{Time: time.Now().Add(-72 * time.Hour), Valid: true},
	}}

	donor := e.donorToken(t)
	admin := e.adminToken(t) // clinic_admin at clinic 100

	t.Run("donor sees own donation with the clinic comment", func(t *testing.T) {
		resp := e.do(t, http.MethodGet, "/api/v1/donor/donations/40", donor, nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out donorDonationDetail
		decodeBody(t, resp, &out)
		if out.RequestNotes == nil || *out.RequestNotes == "" {
			t.Fatalf("expected the clinic comment visible to the donor")
		}
		if out.CompletedAt == nil {
			t.Fatalf("expected an actual donation time")
		}
	})

	t.Run("clinic sees donor data and the filled screening", func(t *testing.T) {
		resp := e.do(t, http.MethodGet, "/api/v1/donations/40", admin, nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out clinicDonationDetail
		decodeBody(t, resp, &out)
		if out.DonorName == "" || out.DonorBloodType == nil {
			t.Fatalf("expected donor name and blood type, got %+v", out)
		}
		if out.Screening == nil || len(out.Screening.Answers) == 0 {
			t.Fatalf("expected the screening survey, got %+v", out.Screening)
		}
	})

	t.Run("clinic opens the donor's full donation history", func(t *testing.T) {
		resp := e.do(t, http.MethodGet, "/api/v1/donations/donor/1", admin, nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out []donationSummary
		decodeBody(t, resp, &out)
		if len(out) != 1 {
			t.Fatalf("want 1 donation in history, got %d", len(out))
		}
	})

	t.Run("clinic can't open another clinic's donation", func(t *testing.T) {
		e.fake.appointments[41] = store.Appointment{
			ID: 41, RequestID: 30, DonorUserID: 1, ClinicID: 999,
			Status:      store.AppointmentStatusCompleted,
			CompletedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
		}
		resp := e.do(t, http.MethodGet, "/api/v1/donations/41", admin, nil)
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})
}
