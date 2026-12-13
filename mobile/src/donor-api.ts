import { request } from './api';

export type Profile = { blood_type: string; is_available: boolean; travel_radius_m: number; last_donation_date: string | null };
export type Opportunity = { id?: number; request_id: number; clinic_name: string; blood_type: string; urgency: string; needed_by: string | null; distance_m: number | null; status?: string; notes?: string | null; clinic_latitude?: number | null; clinic_longitude?: number | null };
export type Appointment = { id: number; request_id: number; scheduled_at: string; status: string };
export type RecordSummary = { id: number; clinic_name: string; scheduled_at: string; completed_at: string | null };
export type VisitDetail = Appointment & { clinic_name: string; clinic_address: string | null; clinic_latitude: number | null; clinic_longitude: number | null; completed_at: string | null; request_notes: string | null };
export type BookingOptions = { mode: 'slots' | 'recurring' | 'anytime'; slots: { id: number; starts_at: string; booked: boolean }[]; hours: { weekday: number; opens_minute: number; closes_minute: number }[] };
export const pageSize = 10;
export const getProfile = () => request<Profile>('/donor/profile');
export const updateProfile = (body: Partial<Profile>) => request<Profile>('/donor/profile', { method: 'PATCH', body });
export const matches = (offset = 0) => request<Opportunity[]>(`/donor/matches?limit=${pageSize}&offset=${offset}`);
export const openRequests = (offset = 0) => request<Opportunity[]>(`/donor/open-requests?limit=${pageSize}&offset=${offset}`);
export const appointments = (offset = 0) => request<Appointment[]>(`/donor/appointments?limit=${pageSize}&offset=${offset}`);
export const records = (offset = 0) => request<RecordSummary[]>(`/donor/donations?limit=${pageSize}&offset=${offset}`);
export const detail = (kind: 'appointments' | 'donations', id: number) => request<VisitDetail>(`/donor/${kind}/${id}`);
export const cancelAppointment = (id: number) => request<Appointment>(`/donor/appointments/${id}`, { method: 'PATCH' });
export const decline = (item: Opportunity) => request(item.id ? `/donor/matches/${item.id}/respond` : `/donor/open-requests/${item.request_id}/respond`, { method: 'POST', body: { decision: 'decline' } });
export async function bookingOptions(item: Opportunity) {
  const id = item.id ?? (await request<{ match_id: number }>(`/donor/open-requests/${item.request_id}/respond`, { method: 'POST', body: { decision: 'accept' } })).match_id;
  return { id, options: await request<BookingOptions>(`/donor/matches/${id}/booking-options`) };
}
export const book = (id: number, body: { slot_id: number } | { scheduled_at: string }) => request<Appointment>(`/donor/matches/${id}/appointment`, { method: 'POST', body });
// Fetch all pages for the one-active-booking hint; the server still validates every booking.
export async function activeAppointments() {
  const active: Appointment[] = [];
  for (let offset = 0; ; offset += 200) {
    const rows = await request<Appointment[]>(`/donor/appointments?limit=200&offset=${offset}`);
    active.push(...rows.filter(row => row.status === 'scheduled'));
    if (rows.length < 200) return active;
  }
}
