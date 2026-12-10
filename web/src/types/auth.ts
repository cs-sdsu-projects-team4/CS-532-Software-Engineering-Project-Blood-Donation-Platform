// Shapes mirror the Go backend auth contract (see backend/internal/http/auth.go).

export type Role =
  | "donor"
  | "clinic_employee"
  | "clinic_admin"
  | "system_admin";

export interface User {
  id: number;
  email: string;
  role: Role;
  full_name: string;
  phone: string | null;
  /** Donors must finish stage-2 (screening + blood type); always true otherwise. */
  onboarding_complete: boolean;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

/** Response from POST /auth/login (and /auth/register): user + token pair. */
export interface AuthResponse {
  user: User;
  tokens: TokenPair;
}

/** Donor self-registration payload (POST /auth/register, FR-01). */
export interface RegisterDonorInput {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  blood_type?: string; // one of the 8 types or "unknown"
  age_18_or_older: boolean;
  travel_radius_m?: number;
  // Donors no longer send a location at registration; the browser's geolocation
  // is captured silently after sign-in (PUT /donor/location).
}
