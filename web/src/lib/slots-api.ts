import { apiFetch } from "./api";
import type { Slot } from "../types/slot";

/** GET /slots — the caller clinic's bookable slots (with booked flag). */
export function listClinicSlots(): Promise<Slot[]> {
  return apiFetch<Slot[]>("/v1/slots");
}

/** POST /slots — publish a new bookable slot (RFC3339 start). */
export function createSlot(startsAt: string): Promise<Slot> {
  return apiFetch<Slot>("/v1/slots", {
    method: "POST",
    body: { starts_at: startsAt },
  });
}

/** DELETE /slots/{id} — remove an unbooked slot. */
export function deleteSlot(id: number): Promise<void> {
  return apiFetch<void>(`/v1/slots/${id}`, { method: "DELETE" });
}

/** GET /donor/matches/{id}/appointment-slots — open slots a donor can book. */
export function listMatchSlots(matchId: number): Promise<Slot[]> {
  return apiFetch<Slot[]>(`/v1/donor/matches/${matchId}/appointment-slots`);
}
