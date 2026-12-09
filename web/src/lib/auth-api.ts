import { apiFetch } from "./api";
import { API_BASE_URL } from "./env";
import type {
  AuthResponse,
  RegisterDonorInput,
  TokenPair,
  User,
} from "../types/auth";

/** Which OAuth sign-in buttons the backend has configured. */
export interface OAuthProviders {
  google: boolean;
}

/** GET /auth/oauth/providers — which social sign-ins are available. */
export function getOAuthProviders(): Promise<OAuthProviders> {
  return apiFetch<OAuthProviders>("/v1/auth/oauth/providers", { auth: false });
}

/** Full-page URL that starts the Google sign-in flow (handled by the backend). */
export function googleLoginUrl(): string {
  return `${API_BASE_URL}/v1/auth/oauth/google/login`;
}

/** POST /auth/login — exchange credentials for a user + token pair. */
export function login(email: string, password: string): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/v1/auth/login", {
    method: "POST",
    auth: false,
    body: { email, password },
  });
}

/** Response to signup: the account, plus whether email verification is pending. */
export interface RegisterResult {
  user: User;
  verification_required: boolean;
}

/** POST /auth/register — donor self-registration (FR-01). No session is issued;
 *  the donor must verify their email before logging in. */
export function registerDonor(
  input: RegisterDonorInput,
): Promise<RegisterResult> {
  return apiFetch<RegisterResult>("/v1/auth/register", {
    method: "POST",
    auth: false,
    body: input,
  });
}

/** POST /auth/verify-email — confirm an account's email with a token. */
export function verifyEmail(token: string): Promise<void> {
  return apiFetch<void>("/v1/auth/verify-email", {
    method: "POST",
    auth: false,
    body: { token },
  });
}

/** POST /auth/resend-verification — resend the verification email. */
export function resendVerification(email: string): Promise<void> {
  return apiFetch<void>("/v1/auth/resend-verification", {
    method: "POST",
    auth: false,
    body: { email },
  });
}

/** POST /auth/forgot-password — email a password-reset link. */
export function forgotPassword(email: string): Promise<void> {
  return apiFetch<void>("/v1/auth/forgot-password", {
    method: "POST",
    auth: false,
    body: { email },
  });
}

/** POST /auth/reset-password — set a new password using a reset token. */
export function resetPassword(token: string, newPassword: string): Promise<void> {
  return apiFetch<void>("/v1/auth/reset-password", {
    method: "POST",
    auth: false,
    body: { token, new_password: newPassword },
  });
}

/** POST /auth/refresh — exchange a refresh token for a fresh token pair. */
export function refreshTokens(refreshToken: string): Promise<TokenPair> {
  return apiFetch<TokenPair>("/v1/auth/refresh", {
    method: "POST",
    auth: false,
    body: { refresh_token: refreshToken },
  });
}

/** GET /auth/me — the authenticated caller's own account. */
export function fetchCurrentUser(): Promise<User> {
  return apiFetch<User>("/v1/auth/me");
}
