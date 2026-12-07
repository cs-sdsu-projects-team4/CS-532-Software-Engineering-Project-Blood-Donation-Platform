import { apiFetch } from "./api";
import type { Appointment, AppointmentOutcome } from "../types/appointment";

/** GET /appointments — all appointments at the caller's clinic. */
export function listClinicAppointments(): Promise<Appointment[]> {
  return apiFetch<Appointment[]>("/v1/appointments");
}

/** PATCH /appointments/{id} — clinic staff record an appointment's outcome. */
export function updateAppointmentStatus(
  id: number,
  status: AppointmentOutcome,
): Promise<Appointment> {
  return apiFetch<Appointment>(`/v1/appointments/${id}`, {
    method: "PATCH",
    body: { status },
  });
}
