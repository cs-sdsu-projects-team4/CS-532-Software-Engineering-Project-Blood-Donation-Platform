import * as SecureStore from 'expo-secure-store';

export type User = { id: number; email: string; role: string; full_name: string; phone?: string | null; onboarding_complete: boolean };
export type Tokens = { access_token: string; refresh_token: string; token_type: string; expires_in: number };
type LoginResult = { user: User; tokens: Tokens };
export function ensureSupportedRole(role: string) {
  if (!['donor', 'clinic_employee', 'clinic_admin', 'system_admin'].includes(role)) throw new Error('Unsupported account role.');
}
const key = 'donor-session';
export const base = process.env.EXPO_PUBLIC_API_BASE_URL?.replace(/\/$/, '');
let tokens: Tokens | null = null;
let refreshInFlight: Promise<boolean> | null = null;
let onSessionExpired: (() => void) | undefined;

export function setSessionExpiredHandler(handler: () => void) { onSessionExpired = handler; }
export async function restoreTokens() {
  const value = await SecureStore.getItemAsync(key);
  if (!value) return false;
  try { tokens = JSON.parse(value) as Tokens; return true; }
  catch { await clearSession(); return false; }
}
async function saveTokens(value: Tokens) {
  await SecureStore.setItemAsync(key, JSON.stringify(value));
  tokens = value;
}
export async function clearSession() { tokens = null; await SecureStore.deleteItemAsync(key); }

async function send(path: string, method: string, body: unknown, authenticated: boolean): Promise<Response> {
  if (!base) throw new Error('Set EXPO_PUBLIC_API_BASE_URL in mobile/.env before starting the app.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    return await fetch(`${base}/v1${path}`, {
      method,
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', ...(authenticated && tokens ? { Authorization: `Bearer ${tokens.access_token}` } : {}) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('Could not reach the server. Check your internet connection and the configured API address.');
  } finally { clearTimeout(timer); }
}
async function refresh(): Promise<boolean> {
  if (!tokens) return false;
  try {
    const response = await send('/auth/refresh', 'POST', { refresh_token: tokens.refresh_token }, false);
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) { await clearSession(); onSessionExpired?.(); }
      return false;
    }
    await saveTokens(await response.json() as Tokens);
    return true;
  } catch { return false; }
}
export async function request<T>(path: string, options: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const { method = 'GET', body, auth = true } = options;
  let response = await send(path, method, body, auth);
  if (response.status === 401 && auth && tokens) {
    refreshInFlight ??= refresh().finally(() => { refreshInFlight = null; });
    if (await refreshInFlight) response = await send(path, method, body, auth);
  }
  if (response.status === 401 && auth) { await clearSession(); onSessionExpired?.(); }
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new ApiError(data?.error?.message || `Request failed (${response.status}).`, response.status, data?.error?.code);
  }
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
export async function login(email: string, password: string): Promise<User> {
  const result = await request<LoginResult>('/auth/login', { method: 'POST', body: { email, password }, auth: false });
  ensureSupportedRole(result.user.role);
  await saveTokens(result.tokens);
  return result.user;
}
export const currentUser = () => request<User>('/auth/me');

export class ApiError extends Error {
  constructor(message: string, public status: number, public code?: string) { super(message); }
}
export type RegisterInput = { email: string; password: string; full_name: string; phone: string; age_18_or_older: boolean; travel_radius_m: number };
export const registerDonor = (input: RegisterInput) => request<{ user: User; verification_required: boolean }>('/auth/register', { method: 'POST', body: input, auth: false });
export const resendVerification = (email: string) => request<void>('/auth/resend-verification', { method: 'POST', body: { email }, auth: false });
export const forgotPassword = (email: string) => request<void>('/auth/forgot-password', { method: 'POST', body: { email }, auth: false });

export async function loginWithTokens(next: Tokens): Promise<User> {
  await saveTokens(next);
  try {
    const user = await currentUser();
    ensureSupportedRole(user.role);
    return user;
  } catch (error) { await clearSession(); throw error; }
}
