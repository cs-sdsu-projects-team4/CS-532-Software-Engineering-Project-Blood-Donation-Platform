import { apiFetch } from "./api";
import { pageQuery, type PageOpts } from "./paging";
import type { Appointment, AppointmentOutcome } from "../types/appointment";

/** GET /appointments — appointments at the caller's clinic (paged). */
export function listClinicAppointments(opts?: PageOpts): Promise<Appointment[]> {
  return apiFetch<Appointment[]>(`/v1/appointments${pageQuery(opts)}`);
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
