import type { Page, Route } from "@playwright/test";

/** JSON helper for a mocked API response. */
function json(route: Route, status: number, body: unknown) {
  return route.fulfill({
    status,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

/** The backend's structured error envelope. */
export function apiError(route: Route, status: number, code: string, message: string) {
  return json(route, status, { error: { code, message } });
}

export const sampleUser = {
  id: 1,
  email: "admin@clinic.test",
  role: "system_admin",
  full_name: "Admin User",
  onboarding_complete: true,
};

export const sampleTokens = {
  access_token: "access-token",
  refresh_token: "refresh-token",
  token_type: "Bearer",
  expires_in: 900,
};

/**
 * Installs a catch-all mock for every /api/** call so no test ever touches a
 * real backend. Call this FIRST; Playwright gives precedence to the most
 * recently registered matching handler, so any specific route added afterwards
 * overrides it. Unknown GETs return an empty list; everything else a bare 200,
 * which is enough for pages to render without network errors.
 */
export async function mockApiBaseline(page: Page) {
  await page.route("**/api/**", (route) => {
    const method = route.request().method();
    if (method === "GET") return json(route, 200, []);
    return json(route, 200, {});
  });
}

/** Mocks the login endpoint to succeed with a session, plus /auth/me. */
export async function mockSuccessfulLogin(page: Page) {
  await page.route("**/api/v1/auth/login", (route) =>
    json(route, 200, { user: sampleUser, tokens: sampleTokens }),
  );
  await page.route("**/api/v1/auth/me", (route) => json(route, 200, sampleUser));
  await page.route("**/api/v1/auth/oauth/providers", (route) =>
    json(route, 200, { google: false }),
  );
}
