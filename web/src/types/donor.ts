// Donor-side shapes, mirroring the Go backend (profile.go, screening.go, matches.go).

export interface DonorProfile {
  user_id: number;
  blood_type: string;
  is_age_eligible: boolean;
  is_available: boolean;
  travel_radius_m: number;
  latitude: number | null;
  longitude: number | null;
  last_donation_date: string | null;
}

export interface UpdateProfileInput {
  blood_type?: string;
  is_available?: boolean;
  travel_radius_m?: number;
  latitude?: number | null;
  longitude?: number | null;
  last_donation_date?: string | null;
}

export interface ScreeningQuestion {
  id: string;
  prompt: string;
  flag_answer: boolean;
}

export interface ScreeningResult {
  has_flags: boolean;
  guidance: string;
  flagged_question_ids: string[];
  submitted_at?: string;
}

export type DonorMatchStatus = "notified" | "accepted" | "declined" | "expired";

export interface DonorMatch {
  id: number;
  request_id: number;
  distance_m: number | null;
  status: DonorMatchStatus;
  notified_at: string | null;
  responded_at: string | null;
  blood_type: string;
  urgency: string;
  needed_by: string | null;
  notes: string | null;
  clinic_id: number;
  clinic_name: string;
  clinic_latitude: number | null;
  clinic_longitude: number | null;
}

export type MatchDecision = "accept" | "decline";

/** An approved request a donor is eligible for but not yet matched to (#10). */
export interface OpenRequest {
  request_id: number;
  blood_type: string;
  urgency: string;
  needed_by: string | null;
  clinic_id: number;
  clinic_name: string;
  distance_m: number | null;
}
