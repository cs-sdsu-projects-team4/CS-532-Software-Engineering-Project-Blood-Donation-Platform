import { apiFetch } from "./api";
import type {
  Availability,
  BookingOptions,
  ClinicHour,
} from "../types/availability";

/** GET /clinic/availability — the caller clinic's booking mode + hours. */
export function getAvailability(): Promise<Availability> {
  return apiFetch<Availability>("/v1/clinic/availability");
}

/** PUT /clinic/availability — set the booking mode and recurring hours. */
export function putAvailability(
  mode: Availability["mode"],
  hours: ClinicHour[],
): Promise<Availability> {
  return apiFetch<Availability>("/v1/clinic/availability", {
    method: "PUT",
    body: { mode, hours },
  });
}

/** GET /donor/matches/{id}/booking-options — how to pick a time for a match. */
export function getBookingOptions(matchId: number): Promise<BookingOptions> {
  return apiFetch<BookingOptions>(
    `/v1/donor/matches/${matchId}/booking-options`,
  );
}
