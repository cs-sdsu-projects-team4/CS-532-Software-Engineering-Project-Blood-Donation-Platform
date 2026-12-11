import { apiFetch } from "./api";
import { pageQuery, type PageOpts } from "./paging";
import type {
  Appointment,
  DonorAppointmentDetail,
} from "../types/appointment";
import type {
  DonorMatch,
  DonorProfile,
  MatchDecision,
  OpenRequest,
  ScreeningQuestion,
  ScreeningResult,
  UpdateProfileInput,
} from "../types/donor";

/** GET /donor/profile — the caller's donor profile. */
export function getMyProfile(): Promise<DonorProfile> {
  return apiFetch<DonorProfile>("/v1/donor/profile");
}

/** PATCH /donor/profile — update availability, radius, blood type, location. */
export function updateMyProfile(
  input: UpdateProfileInput,
): Promise<DonorProfile> {
  return apiFetch<DonorProfile>("/v1/donor/profile", {
    method: "PATCH",
    body: input,
  });
}

/**
 * PUT /donor/location — silently store the browser's geolocation. Donors never
 * pick a location on a map; the client captures it and sends it here (on login).
 * The coordinates are private: used only for distance-to-clinic matching and
 * never shown anywhere.
 */
export function setMyLocation(
  latitude: number,
  longitude: number,
): Promise<void> {
  return apiFetch<void>("/v1/donor/location", {
    method: "PUT",
    body: { latitude, longitude },
  });
}

/** GET /screening/questions — the preliminary questionnaire (FR-03). */
export async function getScreeningQuestions(): Promise<ScreeningQuestion[]> {
  const res = await apiFetch<{ questions: ScreeningQuestion[] }>(
    "/v1/screening/questions",
  );
  return res.questions;
}

/** POST /screening — submit answers + blood type (stage 2); returns guidance.
 *  phone is sent only for accounts that lack one (OAuth signups). */
export function submitScreening(
  answers: Record<string, boolean>,
  bloodType: string,
  phone?: string,
): Promise<ScreeningResult> {
  return apiFetch<ScreeningResult>("/v1/screening", {
    method: "POST",
    body: { answers, blood_type: bloodType, phone: phone ?? "" },
  });
}

/** GET /screening/me — the caller's latest screening result (404 if none). */
export function getMyScreening(): Promise<ScreeningResult> {
  return apiFetch<ScreeningResult>("/v1/screening/me");
}

/** GET /donor/matches — requests the caller was matched to (FR-10). */
export function listMyMatches(): Promise<DonorMatch[]> {
  return apiFetch<DonorMatch[]>("/v1/donor/matches");
}

/** POST /donor/matches/{id}/respond — accept or decline a match. */
export function respondToMatch(
  id: number,
  decision: MatchDecision,
): Promise<DonorMatch> {
  return apiFetch<DonorMatch>(`/v1/donor/matches/${id}/respond`, {
    method: "POST",
    body: { decision },
  });
}

/**
 * POST /donor/matches/{id}/appointment — book a time. Depending on the clinic's
 * booking mode the payload carries a slot_id (slots) or a scheduled_at ISO
 * string (anytime/recurring).
 */
export function bookAppointment(
  matchId: number,
  payload: { slot_id?: number; scheduled_at?: string },
): Promise<Appointment> {
  return apiFetch<Appointment>(`/v1/donor/matches/${matchId}/appointment`, {
    method: "POST",
    body: payload,
  });
}

/** GET /donor/open-requests — eligible approved requests not yet matched (#10). */
export function listOpenRequests(): Promise<OpenRequest[]> {
  return apiFetch<OpenRequest[]>("/v1/donor/open-requests");
}

/**
 * POST /donor/open-requests/{id}/respond — accept/decline an open request.
 * Accepting materialises a match and returns its id so the caller can book it
 * straight away (one-step reserve, #3).
 */
export function respondToOpenRequest(
  requestId: number,
  decision: MatchDecision,
): Promise<{ match_id: number; status: string }> {
  return apiFetch<{ match_id: number; status: string }>(
    `/v1/donor/open-requests/${requestId}/respond`,
    { method: "POST", body: { decision } },
  );
}

/** GET /donor/appointments — the caller's booked appointments (paged). */
export function listMyAppointments(opts?: PageOpts): Promise<Appointment[]> {
  return apiFetch<Appointment[]>(`/v1/donor/appointments${pageQuery(opts)}`);
}

/**
 * GET /donor/appointments/{id} — one of the caller's appointments with the
 * clinic context (name, address, map coordinates) needed to attend it.
 */
export function getMyAppointment(
  id: number,
): Promise<DonorAppointmentDetail> {
  return apiFetch<DonorAppointmentDetail>(`/v1/donor/appointments/${id}`);
}

/** PATCH /donor/appointments/{id} — cancel the caller's own appointment. */
export function cancelMyAppointment(id: number): Promise<Appointment> {
  return apiFetch<Appointment>(`/v1/donor/appointments/${id}`, {
    method: "PATCH",
  });
}
