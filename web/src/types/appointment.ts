// Shapes mirror the Go backend appointment contract
// (backend/internal/http/appointments.go).

export type AppointmentStatus =
  | "scheduled"
  | "completed"
  | "cancelled"
  | "no_show";

/** Outcomes clinic staff may record via PATCH /appointments/{id}. */
export type AppointmentOutcome = "completed" | "no_show" | "cancelled";

export const APPOINTMENT_OUTCOMES: AppointmentOutcome[] = [
  "completed",
  "no_show",
  "cancelled",
];

export interface Appointment {
  id: number;
  request_id: number;
  donor_user_id: number;
  clinic_id: number;
  scheduled_at: string;
  status: AppointmentStatus;
  created_at: string;
  updated_at: string;
}

/**
 * A donor's own appointment with the clinic context they need to attend —
 * returned by GET /donor/appointments/{id}. The donor's own location is never
 * part of this.
 */
export interface DonorAppointmentDetail {
  id: number;
  request_id: number;
  clinic_id: number;
  scheduled_at: string;
  status: AppointmentStatus;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
  clinic_name: string;
  clinic_address: string | null;
  clinic_latitude: number | null;
  clinic_longitude: number | null;
  request_notes: string | null;
}
