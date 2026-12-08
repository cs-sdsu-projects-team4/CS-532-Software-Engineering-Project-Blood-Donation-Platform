import { apiFetch } from "./api";
import type { User } from "../types/auth";

export interface UpdateAccountInput {
  full_name: string;
  email: string;
  phone?: string;
}

/** PATCH /account — change the caller's own name, email, and phone. */
export function updateAccount(input: UpdateAccountInput): Promise<User> {
  return apiFetch<User>("/v1/account", { method: "PATCH", body: input });
}

/** POST /account/password — change the caller's password. */
export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  return apiFetch<void>("/v1/account/password", {
    method: "POST",
    body: { current_password: currentPassword, new_password: newPassword },
  });
}

/** DELETE /account — soft-delete the caller's own account. */
export function deleteAccount(): Promise<void> {
  return apiFetch<void>("/v1/account", { method: "DELETE" });
}
