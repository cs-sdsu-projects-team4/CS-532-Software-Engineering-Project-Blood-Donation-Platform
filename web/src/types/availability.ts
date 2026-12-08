import type { Slot } from "./slot";

export type BookingMode = "slots" | "recurring" | "anytime";

export const BOOKING_MODES: BookingMode[] = ["slots", "recurring", "anytime"];

/** One weekday's open window; minutes from midnight, weekday 0 = Sunday. */
export interface ClinicHour {
  weekday: number;
  opens_minute: number;
  closes_minute: number;
}

export interface Availability {
  mode: BookingMode;
  hours: ClinicHour[];
}

/** What a donor needs to pick a booking time for a given match. */
export interface BookingOptions {
  mode: BookingMode;
  slots: Slot[];
  hours: ClinicHour[];
}
