package http

import (
	"context"
	"time"

	"github.com/blood-donation/backend/internal/store"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgtype"
)

// fakeStore is an in-memory store.Querier for handler tests, so we can exercise
// the HTTP layer (validation, auth, RBAC, response shapes) without a database.
// Only the methods the non-transactional handlers under test call are implemented
// with real behavior. The embedded store.Querier satisfies the rest of the
// interface; any unimplemented method panics if a test unexpectedly calls it,
// which keeps this fake from breaking the build every time a query is added.
type fakeStore struct {
	store.Querier
	usersByEmail map[string]store.User
	usersByID    map[int64]store.User
	profiles     map[int64]store.GetDonorProfileRow
	screenings   map[int64][]store.ScreeningResponse
	memberships  map[int64]store.ClinicMember
	requests     map[int64]store.GetBloodRequestRow
	clinics      map[int64]store.GetClinicRow
	matches      map[int64]store.DonorMatch
	appointments map[int64]store.Appointment
	slots        map[int64]store.AppointmentSlot
	nextReqID    int64
	nextClinicID int64
	nextApptID   int64
	matchCount   int               // how many matches MatchRequestDonors returns
	bookingMode  store.BookingMode // clinic booking mode (defaults to slots)
}

var _ store.Querier = (*fakeStore)(nil)

func newFakeStore() *fakeStore {
	return &fakeStore{
		usersByEmail: map[string]store.User{},
		usersByID:    map[int64]store.User{},
		profiles:     map[int64]store.GetDonorProfileRow{},
		screenings:   map[int64][]store.ScreeningResponse{},
		memberships:  map[int64]store.ClinicMember{},
		requests:     map[int64]store.GetBloodRequestRow{},
		clinics:      map[int64]store.GetClinicRow{},
		matches:      map[int64]store.DonorMatch{},
		appointments: map[int64]store.Appointment{},
		slots:        map[int64]store.AppointmentSlot{},
	}
}

func (f *fakeStore) GetAppointmentSlot(_ context.Context, id int64) (store.AppointmentSlot, error) {
	s, ok := f.slots[id]
	if !ok {
		return store.AppointmentSlot{}, pgx.ErrNoRows
	}
	return s, nil
}

func (f *fakeStore) GetClinicBookingMode(_ context.Context, _ int64) (store.BookingMode, error) {
	if f.bookingMode == "" {
		return store.BookingModeSlots, nil
	}
	return f.bookingMode, nil
}

func (f *fakeStore) addUser(u store.User) {
	u.EmailVerified = true // seeded users represent existing, verified accounts
	f.usersByEmail[u.Email] = u
	f.usersByID[u.ID] = u
}

// --- implemented behavior ---

func (f *fakeStore) GetUserByEmail(_ context.Context, email string) (store.GetUserByEmailRow, error) {
	u, ok := f.usersByEmail[email]
	if !ok {
		return store.GetUserByEmailRow{}, pgx.ErrNoRows
	}
	return store.GetUserByEmailRow{
		ID: u.ID, Email: u.Email, PasswordHash: u.PasswordHash, Role: u.Role,
		FullName: u.FullName, Phone: u.Phone, EmailVerified: u.EmailVerified,
		CreatedAt: u.CreatedAt, UpdatedAt: u.UpdatedAt,
	}, nil
}

func (f *fakeStore) GetUserByID(_ context.Context, id int64) (store.GetUserByIDRow, error) {
	u, ok := f.usersByID[id]
	if !ok {
		return store.GetUserByIDRow{}, pgx.ErrNoRows
	}
	return store.GetUserByIDRow{
		ID: u.ID, Email: u.Email, Role: u.Role, FullName: u.FullName,
		Phone: u.Phone, CreatedAt: u.CreatedAt, UpdatedAt: u.UpdatedAt,
	}, nil
}

func (f *fakeStore) GetDonorProfile(_ context.Context, userID int64) (store.GetDonorProfileRow, error) {
	p, ok := f.profiles[userID]
	if !ok {
		return store.GetDonorProfileRow{}, pgx.ErrNoRows
	}
	return p, nil
}

func (f *fakeStore) SetDonorLastDonation(_ context.Context, arg store.SetDonorLastDonationParams) error {
	p, ok := f.profiles[arg.UserID]
	if !ok {
		return pgx.ErrNoRows
	}
	p.LastDonationDate = arg.LastDonationDate
	f.profiles[arg.UserID] = p
	return nil
}

func (f *fakeStore) UpdateDonorProfile(_ context.Context, arg store.UpdateDonorProfileParams) (store.UpdateDonorProfileRow, error) {
	p, ok := f.profiles[arg.UserID]
	if !ok {
		return store.UpdateDonorProfileRow{}, pgx.ErrNoRows
	}
	p.BloodType = arg.BloodType
	p.IsAvailable = arg.IsAvailable
	p.TravelRadiusM = arg.TravelRadiusM
	p.Latitude = arg.Latitude
	p.Longitude = arg.Longitude
	p.LastDonationDate = arg.LastDonationDate
	f.profiles[arg.UserID] = p
	return store.UpdateDonorProfileRow(p), nil
}

func (f *fakeStore) CreateScreeningResponse(_ context.Context, arg store.CreateScreeningResponseParams) (store.ScreeningResponse, error) {
	row := store.ScreeningResponse{
		ID:          int64(len(f.screenings[arg.DonorUserID]) + 1),
		DonorUserID: arg.DonorUserID,
		Answers:     arg.Answers,
		HasFlags:    arg.HasFlags,
		SubmittedAt: pgtype.Timestamptz{Time: time.Now(), Valid: true},
	}
	f.screenings[arg.DonorUserID] = append(f.screenings[arg.DonorUserID], row)
	return row, nil
}

func (f *fakeStore) SetUserPhone(_ context.Context, arg store.SetUserPhoneParams) error {
	if u, ok := f.usersByID[arg.ID]; ok {
		u.Phone = arg.Phone
		f.usersByID[arg.ID] = u
	}
	return nil
}

func (f *fakeStore) SetDonorBloodType(_ context.Context, arg store.SetDonorBloodTypeParams) error {
	if p, ok := f.profiles[arg.UserID]; ok {
		p.BloodType = arg.BloodType
		f.profiles[arg.UserID] = p
	}
	return nil
}

func (f *fakeStore) GetLatestScreeningResponse(_ context.Context, donorUserID int64) (store.ScreeningResponse, error) {
	rows := f.screenings[donorUserID]
	if len(rows) == 0 {
		return store.ScreeningResponse{}, pgx.ErrNoRows
	}
	return rows[len(rows)-1], nil
}

// --- requests, matching & notifications (PR3) ---

func (f *fakeStore) GetClinicMembershipByUser(_ context.Context, userID int64) (store.ClinicMember, error) {
	m, ok := f.memberships[userID]
	if !ok {
		return store.ClinicMember{}, pgx.ErrNoRows
	}
	return m, nil
}

func (f *fakeStore) CreateBloodRequest(_ context.Context, arg store.CreateBloodRequestParams) (store.CreateBloodRequestRow, error) {
	f.nextReqID++
	row := store.GetBloodRequestRow{
		ID:          f.nextReqID,
		ClinicID:    arg.ClinicID,
		CreatedBy:   arg.CreatedBy,
		BloodType:   arg.BloodType,
		UnitsNeeded: arg.UnitsNeeded,
		Urgency:     arg.Urgency,
		Status:      store.RequestStatusPendingApproval,
		RadiusM:     arg.RadiusM,
	}
	f.requests[row.ID] = row
	return store.CreateBloodRequestRow(row), nil
}

func (f *fakeStore) GetBloodRequest(_ context.Context, id int64) (store.GetBloodRequestRow, error) {
	row, ok := f.requests[id]
	if !ok {
		return store.GetBloodRequestRow{}, pgx.ErrNoRows
	}
	return row, nil
}

func (f *fakeStore) ApproveBloodRequest(_ context.Context, arg store.ApproveBloodRequestParams) (store.ApproveBloodRequestRow, error) {
	row, ok := f.requests[arg.ID]
	if !ok || row.Status != store.RequestStatusPendingApproval {
		// Mirrors the SQL status guard: only a pending request transitions.
		return store.ApproveBloodRequestRow{}, pgx.ErrNoRows
	}
	row.Status = store.RequestStatusApproved
	row.ApprovedBy = arg.ApprovedBy
	f.requests[arg.ID] = row
	return store.ApproveBloodRequestRow(row), nil
}

func (f *fakeStore) SetBloodRequestStatus(_ context.Context, arg store.SetBloodRequestStatusParams) (store.SetBloodRequestStatusRow, error) {
	row, ok := f.requests[arg.ID]
	if !ok {
		return store.SetBloodRequestStatusRow{}, pgx.ErrNoRows
	}
	row.Status = arg.Status
	f.requests[arg.ID] = row
	return store.SetBloodRequestStatusRow(row), nil
}

func (f *fakeStore) MatchRequestDonors(_ context.Context, arg store.MatchRequestDonorsParams) ([]store.DonorMatch, error) {
	out := make([]store.DonorMatch, f.matchCount)
	for i := range out {
		out[i] = store.DonorMatch{ID: int64(i + 1), RequestID: arg.RequestID, DonorUserID: int64(i + 1)}
	}
	return out, nil
}

func (f *fakeStore) GetDonorMatch(_ context.Context, id int64) (store.DonorMatch, error) {
	m, ok := f.matches[id]
	if !ok {
		return store.DonorMatch{}, pgx.ErrNoRows
	}
	return m, nil
}

func (f *fakeStore) RespondToMatch(_ context.Context, arg store.RespondToMatchParams) (store.DonorMatch, error) {
	m, ok := f.matches[arg.ID]
	// Mirror the SQL guards: only the owning donor, only from 'notified'.
	if !ok || m.DonorUserID != arg.DonorUserID || m.Status != store.MatchStatusNotified {
		return store.DonorMatch{}, pgx.ErrNoRows
	}
	m.Status = arg.Status
	m.RespondedAt = pgtype.Timestamptz{Time: time.Now(), Valid: true}
	f.matches[arg.ID] = m
	return m, nil
}

func (f *fakeStore) MarkMatchAccepted(_ context.Context, arg store.MarkMatchAcceptedParams) (store.DonorMatch, error) {
	m, ok := f.matches[arg.ID]
	// Mirror the SQL guards: owning donor, from 'notified' or already 'accepted'.
	if !ok || m.DonorUserID != arg.DonorUserID ||
		(m.Status != store.MatchStatusNotified && m.Status != store.MatchStatusAccepted) {
		return store.DonorMatch{}, pgx.ErrNoRows
	}
	m.Status = store.MatchStatusAccepted
	m.RespondedAt = pgtype.Timestamptz{Time: time.Now(), Valid: true}
	f.matches[arg.ID] = m
	return m, nil
}

func (f *fakeStore) ResetMatchForRebooking(_ context.Context, arg store.ResetMatchForRebookingParams) error {
	for id, m := range f.matches {
		if m.RequestID == arg.RequestID && m.DonorUserID == arg.DonorUserID &&
			m.Status == store.MatchStatusAccepted {
			m.Status = store.MatchStatusNotified
			m.RespondedAt = pgtype.Timestamptz{}
			f.matches[id] = m
		}
	}
	return nil
}

func (f *fakeStore) ListMatchesForDonor(_ context.Context, arg store.ListMatchesForDonorParams) ([]store.ListMatchesForDonorRow, error) {
	out := []store.ListMatchesForDonorRow{}
	for _, m := range f.matches {
		if m.DonorUserID == arg.DonorUserID {
			out = append(out, store.ListMatchesForDonorRow{ID: m.ID, RequestID: m.RequestID, Status: m.Status})
		}
	}
	return out, nil
}

func (f *fakeStore) CreateAppointment(_ context.Context, arg store.CreateAppointmentParams) (store.Appointment, error) {
	f.nextApptID++
	a := store.Appointment{
		ID:          f.nextApptID,
		RequestID:   arg.RequestID,
		DonorUserID: arg.DonorUserID,
		ClinicID:    arg.ClinicID,
		ScheduledAt: arg.ScheduledAt,
		Status:      store.AppointmentStatusScheduled,
	}
	f.appointments[a.ID] = a
	return a, nil
}

func (f *fakeStore) GetAppointment(_ context.Context, id int64) (store.Appointment, error) {
	a, ok := f.appointments[id]
	if !ok {
		return store.Appointment{}, pgx.ErrNoRows
	}
	return a, nil
}

func (f *fakeStore) SetAppointmentStatus(_ context.Context, arg store.SetAppointmentStatusParams) (store.Appointment, error) {
	a, ok := f.appointments[arg.ID]
	if !ok {
		return store.Appointment{}, pgx.ErrNoRows
	}
	a.Status = arg.Status
	f.appointments[arg.ID] = a
	return a, nil
}

func (f *fakeStore) CancelScheduledAppointmentsForRequest(_ context.Context, requestID int64) error {
	for id, a := range f.appointments {
		if a.RequestID == requestID && a.Status == store.AppointmentStatusScheduled {
			a.Status = store.AppointmentStatusCancelled
			f.appointments[id] = a
		}
	}
	return nil
}

func (f *fakeStore) MarkAppointmentCompleted(_ context.Context, id int64) (store.Appointment, error) {
	a, ok := f.appointments[id]
	if !ok {
		return store.Appointment{}, pgx.ErrNoRows
	}
	a.Status = store.AppointmentStatusCompleted
	a.CompletedAt = pgtype.Timestamptz{Time: time.Now(), Valid: true}
	f.appointments[id] = a
	return a, nil
}

// --- donation records (completed appointments) ---

func (f *fakeStore) ListClinicDonations(_ context.Context, arg store.ListClinicDonationsParams) ([]store.ListClinicDonationsRow, error) {
	out := []store.ListClinicDonationsRow{}
	for _, a := range f.appointments {
		if a.ClinicID != arg.ClinicID || a.Status != store.AppointmentStatusCompleted {
			continue
		}
		out = append(out, store.ListClinicDonationsRow{
			ID: a.ID, RequestID: a.RequestID, DonorUserID: a.DonorUserID,
			ScheduledAt: a.ScheduledAt, CompletedAt: a.CompletedAt,
			DonorName:      f.usersByID[a.DonorUserID].FullName,
			DonorBloodType: pgtype.Text{String: f.profiles[a.DonorUserID].BloodType, Valid: f.profiles[a.DonorUserID].BloodType != ""},
		})
	}
	return out, nil
}

func (f *fakeStore) GetClinicDonationDetail(_ context.Context, id int64) (store.GetClinicDonationDetailRow, error) {
	a, ok := f.appointments[id]
	if !ok || a.Status != store.AppointmentStatusCompleted {
		return store.GetClinicDonationDetailRow{}, pgx.ErrNoRows
	}
	u := f.usersByID[a.DonorUserID]
	return store.GetClinicDonationDetailRow{
		ID: a.ID, RequestID: a.RequestID, ClinicID: a.ClinicID, DonorUserID: a.DonorUserID,
		ScheduledAt: a.ScheduledAt, CompletedAt: a.CompletedAt,
		DonorName: u.FullName, DonorEmail: u.Email, DonorPhone: u.Phone,
		DonorBloodType: pgtype.Text{String: f.profiles[a.DonorUserID].BloodType, Valid: f.profiles[a.DonorUserID].BloodType != ""},
		RequestNotes:   f.requests[a.RequestID].Notes,
	}, nil
}

func (f *fakeStore) ListDonorDonations(_ context.Context, arg store.ListDonorDonationsParams) ([]store.ListDonorDonationsRow, error) {
	out := []store.ListDonorDonationsRow{}
	for _, a := range f.appointments {
		if a.DonorUserID != arg.DonorUserID || a.Status != store.AppointmentStatusCompleted {
			continue
		}
		out = append(out, store.ListDonorDonationsRow{
			ID: a.ID, RequestID: a.RequestID, ClinicID: a.ClinicID,
			ScheduledAt: a.ScheduledAt, CompletedAt: a.CompletedAt,
			ClinicName: f.clinics[a.ClinicID].Name,
		})
	}
	return out, nil
}

func (f *fakeStore) GetDonorDonationDetail(_ context.Context, id int64) (store.GetDonorDonationDetailRow, error) {
	a, ok := f.appointments[id]
	if !ok || a.Status != store.AppointmentStatusCompleted {
		return store.GetDonorDonationDetailRow{}, pgx.ErrNoRows
	}
	c := f.clinics[a.ClinicID]
	return store.GetDonorDonationDetailRow{
		ID: a.ID, RequestID: a.RequestID, DonorUserID: a.DonorUserID, ClinicID: a.ClinicID,
		ScheduledAt: a.ScheduledAt, CompletedAt: a.CompletedAt,
		ClinicName: c.Name, ClinicAddress: c.Address,
		ClinicLatitude: c.Latitude, ClinicLongitude: c.Longitude,
		RequestNotes: f.requests[a.RequestID].Notes,
	}, nil
}

func (f *fakeStore) ListDonationsByDonor(_ context.Context, arg store.ListDonationsByDonorParams) ([]store.ListDonationsByDonorRow, error) {
	out := []store.ListDonationsByDonorRow{}
	for _, a := range f.appointments {
		if a.DonorUserID != arg.DonorUserID || a.Status != store.AppointmentStatusCompleted {
			continue
		}
		out = append(out, store.ListDonationsByDonorRow{
			ID: a.ID, ClinicID: a.ClinicID, ScheduledAt: a.ScheduledAt,
			CompletedAt: a.CompletedAt, ClinicName: f.clinics[a.ClinicID].Name,
		})
	}
	return out, nil
}

func (f *fakeStore) ListAppointmentsForDonor(_ context.Context, arg store.ListAppointmentsForDonorParams) ([]store.Appointment, error) {
	out := []store.Appointment{}
	for _, a := range f.appointments {
		if a.DonorUserID == arg.DonorUserID {
			out = append(out, a)
		}
	}
	return out, nil
}

func (f *fakeStore) ListAppointmentsForClinic(_ context.Context, arg store.ListAppointmentsForClinicParams) ([]store.Appointment, error) {
	out := []store.Appointment{}
	for _, a := range f.appointments {
		if a.ClinicID == arg.ClinicID {
			out = append(out, a)
		}
	}
	return out, nil
}

func (f *fakeStore) CreateActivityLog(_ context.Context, _ store.CreateActivityLogParams) (store.ActivityLog, error) {
	return store.ActivityLog{}, nil
}

func (f *fakeStore) ListPushTokensForUser(_ context.Context, _ int64) ([]store.PushToken, error) {
	return nil, nil
}

// --- clinic/staff administration (BE-PR4) ---

func (f *fakeStore) CreateClinic(_ context.Context, arg store.CreateClinicParams) (store.CreateClinicRow, error) {
	f.nextClinicID++
	row := store.GetClinicRow{
		ID:           f.nextClinicID,
		Name:         arg.Name,
		ContactEmail: arg.ContactEmail,
		ContactPhone: arg.ContactPhone,
		Address:      arg.Address,
		Latitude:     arg.Latitude,
		Longitude:    arg.Longitude,
	}
	f.clinics[row.ID] = row
	return store.CreateClinicRow(row), nil
}

func (f *fakeStore) GetClinic(_ context.Context, id int64) (store.GetClinicRow, error) {
	c, ok := f.clinics[id]
	if !ok {
		return store.GetClinicRow{}, pgx.ErrNoRows
	}
	return c, nil
}

func (f *fakeStore) ListClinics(_ context.Context) ([]store.ListClinicsRow, error) {
	out := []store.ListClinicsRow{}
	for _, c := range f.clinics {
		out = append(out, store.ListClinicsRow(c))
	}
	return out, nil
}

func (f *fakeStore) ListClinicMembers(_ context.Context, _ int64) ([]store.ListClinicMembersRow, error) {
	return nil, nil
}

func (f *fakeStore) ListRecentActivityLogs(_ context.Context, _ int32) ([]store.ActivityLog, error) {
	return nil, nil
}

func (f *fakeStore) ListActivityLogsForEntity(_ context.Context, _ store.ListActivityLogsForEntityParams) ([]store.ActivityLog, error) {
	return nil, nil
}

// --- clinic/request CRUD (RW-PR2) ---

func (f *fakeStore) UpdateClinic(_ context.Context, arg store.UpdateClinicParams) (store.UpdateClinicRow, error) {
	c, ok := f.clinics[arg.ID]
	if !ok {
		return store.UpdateClinicRow{}, pgx.ErrNoRows
	}
	c.Name = arg.Name
	c.ContactEmail = arg.ContactEmail
	c.ContactPhone = arg.ContactPhone
	c.Address = arg.Address
	c.Latitude = arg.Latitude
	c.Longitude = arg.Longitude
	f.clinics[arg.ID] = c
	return store.UpdateClinicRow(c), nil
}

func (f *fakeStore) SoftDeleteClinic(_ context.Context, id int64) (int64, error) {
	if _, ok := f.clinics[id]; !ok {
		return 0, pgx.ErrNoRows
	}
	delete(f.clinics, id) // reads filter soft-deleted; dropping it mirrors that
	return id, nil
}

func (f *fakeStore) UpdateClinicMemberRole(_ context.Context, arg store.UpdateClinicMemberRoleParams) (store.UpdateClinicMemberRoleRow, error) {
	m, ok := f.memberships[arg.UserID]
	if !ok || m.ClinicID != arg.ClinicID {
		return store.UpdateClinicMemberRoleRow{}, pgx.ErrNoRows
	}
	m.Role = arg.Role
	f.memberships[arg.UserID] = m
	u := f.usersByID[arg.UserID]
	return store.UpdateClinicMemberRoleRow{
		ID: m.ID, ClinicID: m.ClinicID, UserID: m.UserID, Role: m.Role,
		CreatedAt: m.CreatedAt, FullName: u.FullName, Email: u.Email,
	}, nil
}

func (f *fakeStore) RemoveClinicMember(_ context.Context, arg store.RemoveClinicMemberParams) (int64, error) {
	m, ok := f.memberships[arg.UserID]
	if !ok || m.ClinicID != arg.ClinicID {
		return 0, pgx.ErrNoRows
	}
	delete(f.memberships, arg.UserID)
	return m.ID, nil
}

func (f *fakeStore) SoftDeleteUser(_ context.Context, id int64) (int64, error) {
	u, ok := f.usersByID[id]
	if !ok {
		return 0, pgx.ErrNoRows
	}
	delete(f.usersByID, id)
	delete(f.usersByEmail, u.Email)
	return id, nil
}

func (f *fakeStore) RemoveClinicMembershipsForUser(_ context.Context, userID int64) error {
	delete(f.memberships, userID)
	return nil
}

func (f *fakeStore) DonorHasScheduledAppointment(_ context.Context, donorUserID int64) (bool, error) {
	for _, a := range f.appointments {
		if a.DonorUserID == donorUserID && a.Status == store.AppointmentStatusScheduled {
			return true, nil
		}
	}
	return false, nil
}

func (f *fakeStore) UpdateBloodRequest(_ context.Context, arg store.UpdateBloodRequestParams) (store.UpdateBloodRequestRow, error) {
	row, ok := f.requests[arg.ID]
	if !ok || row.Status != store.RequestStatusPendingApproval {
		return store.UpdateBloodRequestRow{}, pgx.ErrNoRows
	}
	row.BloodType = arg.BloodType
	row.UnitsNeeded = arg.UnitsNeeded
	row.Urgency = arg.Urgency
	row.RadiusM = arg.RadiusM
	row.Latitude = arg.Latitude
	row.Longitude = arg.Longitude
	row.Notes = arg.Notes
	row.NeededBy = arg.NeededBy
	f.requests[arg.ID] = row
	return store.UpdateBloodRequestRow(row), nil
}
