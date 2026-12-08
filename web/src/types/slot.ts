// Mirrors the Go backend appointment slot (backend/internal/http/slots.go).

export interface Slot {
  id: number;
  clinic_id: number;
  starts_at: string;
  booked: boolean;
  created_at: string;
}
