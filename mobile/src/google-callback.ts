import type { Tokens } from './api';

export const googleCallback = 'blooddonation:///oauth/callback';
// The existing Go handler appends /oauth/callback to APP_BASE_URL.
export const mobileAppBaseURL = 'blooddonation://';

export function parseGoogleCallback(value: string): Tokens {
  const url = new URL(value);
  if (url.protocol !== 'blooddonation:' || url.hostname || url.username || url.password) {
    throw new Error('Unexpected Google sign-in return address.');
  }
  if (url.pathname === '/login' && url.searchParams.has('oauth_error')) {
    throw new Error('Google sign-in failed. Please try again.');
  }
  if (url.pathname !== '/oauth/callback' || url.search) {
    throw new Error('Unexpected Google sign-in return address.');
  }
  const fragment = new URLSearchParams(url.hash.slice(1));
  const access = fragment.get('access_token');
  const refresh = fragment.get('refresh_token');
  const expires = Number(fragment.get('expires_in'));
  const type = fragment.get('token_type');
  if (!access || !refresh || type !== 'Bearer' || !Number.isFinite(expires) || expires <= 0) {
    throw new Error('Google sign-in did not return a valid session.');
  }
  return { access_token: access, refresh_token: refresh, token_type: type, expires_in: expires };
}
