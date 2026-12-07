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
