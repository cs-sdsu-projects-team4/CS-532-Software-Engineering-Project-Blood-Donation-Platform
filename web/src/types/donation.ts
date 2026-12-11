// Donation records — completed appointments, surfaced on the donor and clinic
// Records pages. Mirrors backend records.go.

export interface DonationSummary {
  id: number;
  request_id: number;
  clinic_id: number;
  clinic_name: string;
  scheduled_at: string;
  completed_at: string | null;
}

export interface DonorDonationDetail {
  id: number;
  request_id: number;
  clinic_id: number;
  clinic_name: string;
  clinic_address: string | null;
  clinic_latitude: number | null;
  clinic_longitude: number | null;
  scheduled_at: string;
  completed_at: string | null;
  request_notes: string | null;
}

export interface ClinicDonationSummary {
  id: number;
  request_id: number;
  donor_user_id: number;
  donor_name: string;
  donor_blood_type: string | null;
  scheduled_at: string;
  completed_at: string | null;
}

export interface ScreeningAnswer {
  id: string;
  prompt: string;
  answer: boolean;
  flagged: boolean;
}

export interface ScreeningSummary {
  submitted_at: string;
  has_flags: boolean;
  answers: ScreeningAnswer[];
}

export interface ClinicDonationDetail {
  id: number;
  request_id: number;
  clinic_id: number;
  donor_user_id: number;
  donor_name: string;
  donor_email: string;
  donor_phone: string | null;
  donor_blood_type: string | null;
  scheduled_at: string;
  completed_at: string | null;
  request_notes: string | null;
  screening: ScreeningSummary | null;
}
