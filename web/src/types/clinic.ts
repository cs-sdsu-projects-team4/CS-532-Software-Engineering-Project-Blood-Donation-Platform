// Shapes mirror the Go backend admin contract (backend/internal/http/admin.go).

import type { Role } from "./auth";

export interface Clinic {
  id: number;
  name: string;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  created_at: string;
  updated_at: string;
}

export interface ClinicMember {
  id: number;
  clinic_id: number;
  user_id: number;
  role: Role;
  full_name: string;
  email: string;
  created_at: string;
}

/** Roles a clinic staff account may hold (donor/system_admin are not clinic staff). */
export type StaffRole = "clinic_employee" | "clinic_admin";

export const STAFF_ROLES: StaffRole[] = ["clinic_employee", "clinic_admin"];

export interface CreateClinicInput {
  name: string;
  contact_email?: string;
  contact_phone?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface CreateMemberInput {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  role: StaffRole;
}
