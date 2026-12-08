import { apiFetch } from "./api";
import type { ActivityLog } from "../types/activity";
import type {
  Clinic,
  ClinicMember,
  CreateClinicInput,
  CreateMemberInput,
  StaffRole,
} from "../types/clinic";

/** GET /admin/clinics — all clinics (system_admin). */
export function listClinics(): Promise<Clinic[]> {
  return apiFetch<Clinic[]>("/v1/admin/clinics");
}

/** GET /admin/clinics/{id} — one clinic (system_admin). */
export function getClinic(id: number): Promise<Clinic> {
  return apiFetch<Clinic>(`/v1/admin/clinics/${id}`);
}

/** POST /admin/clinics — provision a new clinic (system_admin). */
export function createClinic(input: CreateClinicInput): Promise<Clinic> {
  return apiFetch<Clinic>("/v1/admin/clinics", {
    method: "POST",
    body: input,
  });
}

/** PATCH /admin/clinics/{id} — edit a clinic (system_admin). */
export function updateClinic(
  id: number,
  input: CreateClinicInput,
): Promise<Clinic> {
  return apiFetch<Clinic>(`/v1/admin/clinics/${id}`, {
    method: "PATCH",
    body: input,
  });
}

/** DELETE /admin/clinics/{id} — soft-delete a clinic (system_admin). */
export function deleteClinic(id: number): Promise<void> {
  return apiFetch<void>(`/v1/admin/clinics/${id}`, { method: "DELETE" });
}

/** GET /admin/clinics/{id}/members — a clinic's staff (system_admin). */
export function listClinicMembers(clinicId: number): Promise<ClinicMember[]> {
  return apiFetch<ClinicMember[]>(`/v1/admin/clinics/${clinicId}/members`);
}

/** PATCH /admin/clinics/{id}/members/{userId} — change a staff role. */
export function updateClinicMemberRole(
  clinicId: number,
  userId: number,
  role: StaffRole,
): Promise<ClinicMember> {
  return apiFetch<ClinicMember>(
    `/v1/admin/clinics/${clinicId}/members/${userId}`,
    { method: "PATCH", body: { role } },
  );
}

/** DELETE /admin/clinics/{id}/members/{userId} — remove staff access. */
export function removeClinicMember(
  clinicId: number,
  userId: number,
): Promise<void> {
  return apiFetch<void>(`/v1/admin/clinics/${clinicId}/members/${userId}`, {
    method: "DELETE",
  });
}

/** POST /admin/clinics/{id}/members — provision a staff account (system_admin). */
export function createClinicMember(
  clinicId: number,
  input: CreateMemberInput,
): Promise<ClinicMember> {
  return apiFetch<ClinicMember>(`/v1/admin/clinics/${clinicId}/members`, {
    method: "POST",
    body: input,
  });
}

/** GET /admin/activity — recent audit-log entries, newest first (system_admin). */
export function listActivity(limit?: number): Promise<ActivityLog[]> {
  const query = limit ? `?limit=${limit}` : "";
  return apiFetch<ActivityLog[]>(`/v1/admin/activity${query}`);
}
