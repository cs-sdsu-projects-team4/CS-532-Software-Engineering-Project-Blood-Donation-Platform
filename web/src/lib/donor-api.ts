import { apiFetch } from "./api";
import type { Appointment } from "../types/appointment";
import type {
  DonorMatch,
  DonorProfile,
  MatchDecision,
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

/** GET /screening/questions — the preliminary questionnaire (FR-03). */
export async function getScreeningQuestions(): Promise<ScreeningQuestion[]> {
  const res = await apiFetch<{ questions: ScreeningQuestion[] }>(
    "/v1/screening/questions",
  );
  return res.questions;
}

/** POST /screening — submit answers; returns non-diagnostic guidance (FR-04). */
export function submitScreening(
  answers: Record<string, boolean>,
): Promise<ScreeningResult> {
  return apiFetch<ScreeningResult>("/v1/screening", {
    method: "POST",
    body: { answers },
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

/** POST /donor/matches/{id}/appointment — book a slot (requires accepted). */
export function bookAppointment(
  matchId: number,
  scheduledAt: string,
): Promise<Appointment> {
  return apiFetch<Appointment>(`/v1/donor/matches/${matchId}/appointment`, {
    method: "POST",
    body: { scheduled_at: scheduledAt },
  });
}

/** GET /donor/appointments — the caller's booked appointments. */
export function listMyAppointments(): Promise<Appointment[]> {
  return apiFetch<Appointment[]>("/v1/donor/appointments");
}

/** PATCH /donor/appointments/{id} — cancel the caller's own appointment. */
export function cancelMyAppointment(id: number): Promise<Appointment> {
  return apiFetch<Appointment>(`/v1/donor/appointments/${id}`, {
    method: "PATCH",
  });
}
