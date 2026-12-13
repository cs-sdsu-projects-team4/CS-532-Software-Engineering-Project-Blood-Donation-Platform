// Package http builds the HTTP router and holds the per-resource handlers.
//
// Business rules do NOT live here — handlers only parse input, call into
// domain/matching/store, and write responses. See CLAUDE.md conventions.
package http

import (
	"log/slog"
	"net/http"
	"time"

	"github.com/blood-donation/backend/internal/auth"
	"github.com/blood-donation/backend/internal/email"
	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
	"github.com/jackc/pgx/v5/pgxpool"
)

// NewRouter wires middleware and routes and returns an http.Handler. tokens
// issues/verifies the JWTs used by the auth middleware and the auth endpoints.
func NewRouter(logger *slog.Logger, db *pgxpool.Pool, tokens *auth.TokenManager, mailer email.Mailer, appBaseURL, googleClientID, googleClientSecret, googleRedirectURL string, corsOrigins []string) http.Handler {
	r := chi.NewRouter()

	// Middleware runs on every request, in order.
	r.Use(middleware.RequestID) // tag each request with an id
	r.Use(middleware.RealIP)    // trust proxy headers for client IP
	r.Use(middleware.Logger)    // log method, path, status, duration
	r.Use(middleware.Recoverer) // turn panics into 500s, don't crash
	r.Use(secureHeaders)        // conservative security response headers
	// Allow configured browser origins to call the API cross-origin (e.g. the web
	// app on a different host). No origins configured = no CORS headers, which is
	// correct for local dev where the Vite proxy makes requests same-origin.
	if len(corsOrigins) > 0 {
		r.Use(cors.Handler(cors.Options{
			AllowedOrigins:   corsOrigins,
			AllowedMethods:   []string{"GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"},
			AllowedHeaders:   []string{"Authorization", "Content-Type"},
			AllowCredentials: false, // auth is a Bearer token, not cookies
			MaxAge:           300,
		}))
	}
	r.Use(middleware.Timeout(30 * time.Second)) // cap request duration

	h := &healthHandler{db: db}

	// Liveness: is the process up? Readiness: can it serve traffic (DB reachable)?
	r.Get("/healthz", h.live)
	r.Get("/readyz", h.ready)

	api := newAPIHandler(logger, db, tokens, mailer, appBaseURL, oauthGoogleConfig{
		ClientID:     googleClientID,
		ClientSecret: googleClientSecret,
		RedirectURL:  googleRedirectURL,
	})
	mountV1(r, api, tokens)

	return r
}

// secureHeaders sets conservative security response headers on every reply. The
// API serves only JSON (never HTML), so these are cheap defence-in-depth against
// content-type sniffing, clickjacking, and referrer leakage. HTTPS/HSTS and CSP
// for the web client are terminated at the nginx layer in deploy/.
func secureHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}

// mountV1 registers all /api/v1 feature routes on r. It is separated from
// NewRouter so tests can mount the same routes against a fake-backed apiHandler.
func mountV1(r chi.Router, api *apiHandler, tokens *auth.TokenManager) {
	r.Route("/api/v1", func(r chi.Router) {
		// --- public: no token required ---
		r.Post("/auth/register", api.registerDonor) // donor self-registration (FR-01)
		r.Post("/auth/login", api.login)
		r.Post("/auth/refresh", api.refresh)
		r.Post("/auth/verify-email", api.verifyEmail)
		r.Post("/auth/resend-verification", api.resendVerification)
		r.Post("/auth/forgot-password", api.forgotPassword)
		r.Post("/auth/reset-password", api.resetPassword)
		r.Get("/auth/oauth/providers", api.oauthProviders)
		r.Get("/auth/oauth/google/login", api.googleLogin)
		r.Get("/auth/oauth/google/callback", api.googleCallback)

		// --- authenticated: valid access token required ---
		r.Group(func(r chi.Router) {
			r.Use(auth.Authenticator(tokens))

			// Any authenticated user can read and manage their own account.
			r.Get("/auth/me", api.me)
			r.Patch("/account", api.updateAccount)
			r.Post("/account/password", api.changePassword)
			r.Delete("/account", api.deleteAccount)

			// Donor-only area (FR-02, FR-03, FR-04). RBAC is enforced here in the
			// backend, never in the clients (FR-12).
			r.Group(func(r chi.Router) {
				r.Use(auth.RequireRole(auth.RoleDonor))

				r.Get("/donor/profile", api.getMyProfile)
				r.Patch("/donor/profile", api.updateMyProfile)
				// Browser-captured geolocation (private; matching only).
				r.Put("/donor/location", api.updateMyLocation)

				r.Get("/screening/questions", api.getQuestionnaire)
				r.Post("/screening", api.submitScreening)
				r.Get("/screening/me", api.getMyScreening)

				// Matches & scheduling for the donor (FR-10, FR-11).
				r.Get("/donor/matches", api.listMyMatches)
				r.Post("/donor/matches/{id}/respond", api.respondToMatch)
				r.Get("/donor/matches/{id}/booking-options", api.matchBookingOptions)
				r.Post("/donor/matches/{id}/appointment", api.bookAppointment)
				r.Get("/donor/appointments", api.listMyAppointments)
				r.Get("/donor/appointments/{id}", api.getMyAppointment)
				r.Patch("/donor/appointments/{id}", api.cancelMyAppointment)

				// Donation records: the donor's completed-donation history.
				r.Get("/donor/donations", api.listMyDonations)
				r.Get("/donor/donations/{id}", api.getMyDonation)

				// Browse & respond to open approved requests (#10).
				r.Get("/donor/open-requests", api.listOpenRequests)
				r.Post("/donor/open-requests/{id}/respond", api.respondOpenRequest)

				// FCM device-token registration for push notifications (FR-09).
				r.Post("/donor/push-tokens", api.registerPushToken)
				r.Delete("/donor/push-tokens", api.unregisterPushToken)
			})

			// Clinic-staff area: creating and viewing blood requests (FR-05).
			// Membership (which clinic) is resolved per-request in the handlers.
			r.Group(func(r chi.Router) {
				r.Use(auth.RequireRole(auth.RoleClinicEmployee, auth.RoleClinicAdmin))

				r.Post("/requests", api.createRequest)
				r.Get("/requests", api.listClinicRequests)
				r.Get("/requests/{id}", api.getRequest)
				r.Patch("/requests/{id}", api.updateRequest)
				r.Get("/requests/{id}/matches", api.listRequestMatches)
				r.Post("/requests/{id}/cancel", api.cancelRequest)
				r.Post("/requests/{id}/fulfill", api.fulfillRequest)

				// Clinic-side appointment views and outcomes (FR-11).
				r.Get("/appointments", api.listClinicAppointments)
				r.Patch("/appointments/{id}", api.updateClinicAppointment)

				// Donation records the clinic received + a donor's full history.
				r.Get("/donations", api.listClinicDonations)
				r.Get("/donations/{id}", api.getClinicDonation)
				r.Get("/donations/donor/{userId}", api.listDonorDonationHistory)

				// Booking availability: mode + recurring hours (#3).
				r.Get("/clinic/availability", api.getClinicAvailability)
				r.Put("/clinic/availability", api.putClinicAvailability)

				// Bookable slot management (#11).
				r.Post("/slots", api.createClinicSlot)
				r.Get("/slots", api.listClinicSlots)
				r.Delete("/slots/{id}", api.deleteClinicSlot)

				// The approval gate is clinic_admin-only (FR-06). A request must
				// be approved before any donor is matched/notified.
				r.Group(func(r chi.Router) {
					r.Use(auth.RequireRole(auth.RoleClinicAdmin))
					r.Post("/requests/{id}/approve", api.approveRequest)
				})
			})

			// System-admin area: provisioning clinics and their staff. Clinics
			// and staff are never self-registered.
			r.Group(func(r chi.Router) {
				r.Use(auth.RequireRole(auth.RoleSystemAdmin))

				r.Post("/admin/clinics", api.createClinic)
				r.Get("/admin/clinics", api.listClinics)
				r.Get("/admin/clinics/{id}", api.getClinic)
				r.Patch("/admin/clinics/{id}", api.updateClinic)
				r.Delete("/admin/clinics/{id}", api.deleteClinic)

				// Clinic staff provisioning (clinic_employee / clinic_admin).
				r.Post("/admin/clinics/{id}/members", api.createClinicMember)
				r.Get("/admin/clinics/{id}/members", api.listClinicMembers)
				r.Patch("/admin/clinics/{id}/members/{userId}", api.updateClinicMember)
				r.Delete("/admin/clinics/{id}/members/{userId}", api.removeClinicMember)

				// Audit feed (FR-13): recent, or filtered by entity.
				r.Get("/admin/activity", api.listActivity)
			})
		})
	})
}
