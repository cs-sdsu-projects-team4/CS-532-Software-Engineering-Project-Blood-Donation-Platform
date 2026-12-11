package http

import (
	"net/http"
	"testing"
	"time"

	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5/pgtype"
)

func futureTS() pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: time.Now().Add(48 * time.Hour), Valid: true}
}

func TestBookAppointment(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.donorToken(t)
	e.fake.requests[10] = store.GetBloodRequestRow{ID: 10, ClinicID: 100, Status: store.RequestStatusApproved}
	e.fake.matches[8] = store.DonorMatch{ID: 8, RequestID: 10, DonorUserID: 1, Status: store.MatchStatusNotified}
	e.fake.matches[9] = store.DonorMatch{ID: 9, RequestID: 10, DonorUserID: 1, Status: store.MatchStatusDeclined}
	// A future open slot at clinic 100, and one belonging to a different clinic.
	e.fake.slots[1] = store.AppointmentSlot{ID: 1, ClinicID: 100, StartsAt: futureTS()}
	e.fake.slots[2] = store.AppointmentSlot{ID: 2, ClinicID: 999, StartsAt: futureTS()}

	// Negative cases run first; the successful booking (last) leaves the donor
	// with an appointment, which would otherwise trip the one-booking guard.
	t.Run("declined match cannot be booked", func(t *testing.T) {
		resp := e.do(t, http.MethodPost, "/api/v1/donor/matches/9/appointment", tok, map[string]any{"slot_id": 1})
		if resp.StatusCode != http.StatusConflict {
			t.Fatalf("got %d, want 409", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("slot at a different clinic rejected", func(t *testing.T) {
		resp := e.do(t, http.MethodPost, "/api/v1/donor/matches/8/appointment", tok, map[string]any{"slot_id": 2})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", resp.StatusCode)
		}
		resp.Body.Close()
	})

	// Booking a 'notified' match is the single accept-and-reserve step (#3): it
	// succeeds AND flips the match to 'accepted'.
	t.Run("booking a notified match accepts and reserves in one step", func(t *testing.T) {
		resp := e.do(t, http.MethodPost, "/api/v1/donor/matches/8/appointment", tok, map[string]any{"slot_id": 1})
		if resp.StatusCode != http.StatusCreated {
			t.Fatalf("got %d, want 201", resp.StatusCode)
		}
		var out appointmentResponse
		decodeBody(t, resp, &out)
		if out.Status != "scheduled" || out.ClinicID != 100 {
			t.Fatalf("unexpected appointment: %+v", out)
		}
		if e.fake.matches[8].Status != store.MatchStatusAccepted {
			t.Fatalf("match 8 status = %q, want accepted", e.fake.matches[8].Status)
		}
	})
}

// A donor can't book a time after the request's needed-by (#1).
func TestBookAppointmentNeededBy(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.donorToken(t)
	soon := pgtype.Timestamptz{Time: time.Now().Add(1 * time.Hour), Valid: true}
	e.fake.requests[11] = store.GetBloodRequestRow{ID: 11, ClinicID: 100, Status: store.RequestStatusApproved, NeededBy: soon}
	e.fake.matches[12] = store.DonorMatch{ID: 12, RequestID: 11, DonorUserID: 1, Status: store.MatchStatusNotified}
	// Slot is well after needed_by (48h out vs 1h) -> must be rejected.
	e.fake.slots[3] = store.AppointmentSlot{ID: 3, ClinicID: 100, StartsAt: futureTS()}

	resp := e.do(t, http.MethodPost, "/api/v1/donor/matches/12/appointment", tok, map[string]any{"slot_id": 3})
	if resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("got %d, want 400", resp.StatusCode)
	}
	resp.Body.Close()
	if e.fake.matches[12].Status != store.MatchStatusNotified {
		t.Fatalf("match 12 should stay notified after a rejected booking, got %q", e.fake.matches[12].Status)
	}
}

func TestBookAppointmentValidation(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.donorToken(t)
	e.fake.requests[10] = store.GetBloodRequestRow{ID: 10, ClinicID: 100, Status: store.RequestStatusApproved}
	e.fake.matches[5] = store.DonorMatch{ID: 5, RequestID: 10, DonorUserID: 1, Status: store.MatchStatusAccepted}

	t.Run("missing slot_id", func(t *testing.T) {
		resp := e.do(t, http.MethodPost, "/api/v1/donor/matches/5/appointment", tok, map[string]any{})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("unknown slot", func(t *testing.T) {
		resp := e.do(t, http.MethodPost, "/api/v1/donor/matches/5/appointment", tok,
			map[string]any{"slot_id": 999})
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})
}

func TestCancelMyAppointment(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	e.fake.appointments[7] = store.Appointment{ID: 7, RequestID: 10, DonorUserID: 1, ClinicID: 100, Status: store.AppointmentStatusScheduled}
	e.fake.appointments[8] = store.Appointment{ID: 8, DonorUserID: 2, ClinicID: 100, Status: store.AppointmentStatusScheduled}
	// The match the donor accepted when booking appointment 7.
	e.fake.matches[20] = store.DonorMatch{ID: 20, RequestID: 10, DonorUserID: 1, Status: store.MatchStatusAccepted}

	t.Run("cancel own appointment resets the match", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/donor/appointments/7", e.donorToken(t), nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out appointmentResponse
		decodeBody(t, resp, &out)
		if out.Status != "cancelled" {
			t.Fatalf("status = %q, want cancelled", out.Status)
		}
		// The clinic should no longer see the donor as committed (#2).
		if e.fake.matches[20].Status != store.MatchStatusNotified {
			t.Fatalf("match 20 status = %q, want notified after cancel", e.fake.matches[20].Status)
		}
	})

	t.Run("cannot cancel another donor's appointment", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/donor/appointments/8", e.donorToken(t), nil)
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})
}

func TestUpdateClinicAppointment(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	admin := e.adminToken(t) // clinic_admin at clinic 100
	e.fake.requests[10] = store.GetBloodRequestRow{ID: 10, ClinicID: 100, Status: store.RequestStatusApproved}
	e.fake.appointments[7] = store.Appointment{ID: 7, RequestID: 10, DonorUserID: 1, ClinicID: 100, Status: store.AppointmentStatusScheduled}
	e.fake.appointments[9] = store.Appointment{ID: 9, DonorUserID: 1, ClinicID: 200, Status: store.AppointmentStatusScheduled}

	t.Run("record outcome completes, records donation, and fulfils the request", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/appointments/7", admin, map[string]any{"status": "completed"})
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out appointmentResponse
		decodeBody(t, resp, &out)
		if out.Status != "completed" {
			t.Fatalf("status = %q, want completed", out.Status)
		}
		// Completing records the donation (#2)...
		if !e.fake.profiles[1].LastDonationDate.Valid {
			t.Fatalf("donor 1 last_donation_date not set after completion")
		}
		// ...and fulfils the linked request (#2).
		if e.fake.requests[10].Status != store.RequestStatusFulfilled {
			t.Fatalf("request 10 status = %q, want fulfilled", e.fake.requests[10].Status)
		}
	})

	t.Run("bad status rejected", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/appointments/7", admin, map[string]any{"status": "banana"})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("cannot touch another clinic's appointment", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/appointments/9", admin, map[string]any{"status": "completed"})
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})
}
