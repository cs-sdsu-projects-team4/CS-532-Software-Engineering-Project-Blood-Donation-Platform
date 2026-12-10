package http

import (
	"fmt"
	"net/http"
	"testing"
)

// pathf builds a request path with an id substituted in.
func pathf(format string, args ...any) string {
	return fmt.Sprintf(format, args...)
}

// seedClinic creates a clinic as the system admin and returns its id.
func seedClinic(t *testing.T, e *testEnv, tok, name string) int64 {
	t.Helper()
	resp := e.do(t, http.MethodPost, "/api/v1/admin/clinics", tok, map[string]any{"name": name})
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("seed clinic: got %d", resp.StatusCode)
	}
	var out clinicResponse
	decodeBody(t, resp, &out)
	return out.ID
}

func TestUpdateClinic(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.systemAdminToken(t)
	id := seedClinic(t, e, tok, "Before")

	t.Run("success", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, pathf("/api/v1/admin/clinics/%d", id), tok,
			map[string]any{"name": "After", "contact_email": "ops@after.example"})
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out clinicResponse
		decodeBody(t, resp, &out)
		if out.Name != "After" {
			t.Fatalf("name not updated: %+v", out)
		}
	})

	t.Run("empty name rejected", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, pathf("/api/v1/admin/clinics/%d", id), tok,
			map[string]any{"name": ""})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("unknown clinic 404", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/admin/clinics/999", tok,
			map[string]any{"name": "X"})
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})
}

func TestDeleteClinic(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.systemAdminToken(t)
	id := seedClinic(t, e, tok, "Doomed")

	resp := e.do(t, http.MethodDelete, pathf("/api/v1/admin/clinics/%d", id), tok, nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("delete: got %d, want 204", resp.StatusCode)
	}
	resp.Body.Close()

	// A soft-deleted clinic is gone from reads.
	resp = e.do(t, http.MethodGet, pathf("/api/v1/admin/clinics/%d", id), tok, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("get after delete: got %d, want 404", resp.StatusCode)
	}
	resp.Body.Close()

	// Deleting again is a 404.
	resp = e.do(t, http.MethodDelete, pathf("/api/v1/admin/clinics/%d", id), tok, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("second delete: got %d, want 404", resp.StatusCode)
	}
	resp.Body.Close()
}

func TestUpdateClinicMember(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.systemAdminToken(t)

	// user 3 is a clinic_employee at clinic 100 (seeded by newTestEnv).
	t.Run("promote to admin", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/admin/clinics/100/members/3", tok,
			map[string]any{"role": "clinic_admin"})
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out clinicMemberResponse
		decodeBody(t, resp, &out)
		if out.Role != "clinic_admin" || out.UserID != 3 {
			t.Fatalf("unexpected member: %+v", out)
		}
	})

	t.Run("bad role rejected", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/admin/clinics/100/members/3", tok,
			map[string]any{"role": "donor"})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("unknown member 404", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/admin/clinics/100/members/999", tok,
			map[string]any{"role": "clinic_admin"})
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})
}

func TestRemoveClinicMember(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.systemAdminToken(t)

	resp := e.do(t, http.MethodDelete, "/api/v1/admin/clinics/100/members/3", tok, nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("remove: got %d, want 204", resp.StatusCode)
	}
	resp.Body.Close()

	resp = e.do(t, http.MethodDelete, "/api/v1/admin/clinics/100/members/3", tok, nil)
	if resp.StatusCode != http.StatusNotFound {
		t.Fatalf("second remove: got %d, want 404", resp.StatusCode)
	}
	resp.Body.Close()
}

// A staff member deleting their own account must also lose their clinic
// membership, otherwise the roster keeps an orphaned row an admin can't clear (#1).
func TestDeleteAccountRemovesMembership(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()

	resp := e.do(t, http.MethodDelete, "/api/v1/account", e.employeeToken(t), nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("delete account: got %d, want 204", resp.StatusCode)
	}
	resp.Body.Close()

	if _, ok := e.fake.memberships[3]; ok {
		t.Fatalf("membership for self-deleted staff user 3 still present")
	}
	if _, ok := e.fake.usersByID[3]; ok {
		t.Fatalf("user 3 was not soft-deleted")
	}
}

// If a staff account was already soft-deleted but its membership lingers (a legacy
// orphan from before the fix), the admin removal must still clear it rather than
// 404 on the already-deleted account (#1).
func TestRemoveClinicMemberAfterSelfDelete(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()

	u := e.fake.usersByID[3]
	delete(e.fake.usersByID, 3)
	delete(e.fake.usersByEmail, u.Email)

	resp := e.do(t, http.MethodDelete, "/api/v1/admin/clinics/100/members/3", e.systemAdminToken(t), nil)
	if resp.StatusCode != http.StatusNoContent {
		t.Fatalf("remove orphaned member: got %d, want 204", resp.StatusCode)
	}
	resp.Body.Close()

	if _, ok := e.fake.memberships[3]; ok {
		t.Fatalf("orphaned membership not removed")
	}
}

func TestUpdateRequest(t *testing.T) {
	e := newTestEnv(t)
	defer e.close()
	tok := e.adminToken(t) // clinic_admin at clinic 100

	// Create a pending request to edit.
	resp := e.do(t, http.MethodPost, "/api/v1/requests", tok,
		map[string]any{"blood_type": "O-", "units_needed": 2})
	if resp.StatusCode != http.StatusCreated {
		t.Fatalf("create request: got %d", resp.StatusCode)
	}
	var created requestResponse
	decodeBody(t, resp, &created)

	t.Run("success while pending", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, pathf("/api/v1/requests/%d", created.ID), tok,
			map[string]any{"blood_type": "A+", "units_needed": 5, "urgency": "urgent"})
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("got %d, want 200", resp.StatusCode)
		}
		var out requestResponse
		decodeBody(t, resp, &out)
		if out.BloodType != "A+" || out.UnitsNeeded != 5 || out.Urgency != "urgent" {
			t.Fatalf("not updated: %+v", out)
		}
	})

	t.Run("invalid units rejected", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, pathf("/api/v1/requests/%d", created.ID), tok,
			map[string]any{"blood_type": "A+", "units_needed": 0})
		if resp.StatusCode != http.StatusBadRequest {
			t.Fatalf("got %d, want 400", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("unknown request 404", func(t *testing.T) {
		resp := e.do(t, http.MethodPatch, "/api/v1/requests/999", tok,
			map[string]any{"blood_type": "A+", "units_needed": 1})
		if resp.StatusCode != http.StatusNotFound {
			t.Fatalf("got %d, want 404", resp.StatusCode)
		}
		resp.Body.Close()
	})

	t.Run("locked once approved", func(t *testing.T) {
		resp := e.do(t, http.MethodPost, pathf("/api/v1/requests/%d/approve", created.ID), tok, nil)
		if resp.StatusCode != http.StatusOK {
			t.Fatalf("approve: got %d", resp.StatusCode)
		}
		resp.Body.Close()
		resp = e.do(t, http.MethodPatch, pathf("/api/v1/requests/%d", created.ID), tok,
			map[string]any{"blood_type": "A+", "units_needed": 1})
		if resp.StatusCode != http.StatusConflict {
			t.Fatalf("edit after approve: got %d, want 409", resp.StatusCode)
		}
		resp.Body.Close()
	})
}
