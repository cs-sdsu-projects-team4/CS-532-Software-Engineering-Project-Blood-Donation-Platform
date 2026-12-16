import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as SecureStore from "expo-secure-store";

import {
  ApiError,
  clearSession,
  ensureSupportedRole,
  login,
  request,
  restoreTokens,
} from "./api";

// Mock Response exposing the subset the api client touches: status, ok,
// statusText, json() and text().
function mockResponse(status: number, body: unknown, statusText = ""): Response {
  const text = body === undefined ? "" : JSON.stringify(body);
  return {
    status,
    ok: status >= 200 && status < 300,
    statusText,
    json: async () => body,
    text: async () => text,
  } as Response;
}

const tokens = {
  access_token: "a1",
  refresh_token: "r1",
  token_type: "Bearer",
  expires_in: 900,
};

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  (SecureStore as unknown as { __reset: () => void }).__reset();
  await clearSession();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ensureSupportedRole", () => {
  it.each(["donor", "clinic_employee", "clinic_admin", "system_admin"])(
    "accepts the known role %s",
    (role) => {
      expect(() => ensureSupportedRole(role)).not.toThrow();
    },
  );

  it("throws on an unknown role", () => {
    expect(() => ensureSupportedRole("superuser")).toThrow(/Unsupported/);
  });
});

describe("request", () => {
  it("returns a parsed JSON body on success", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, { id: 1, email: "d@x.io" }));
    const data = await request<{ id: number }>("/auth/me");
    expect(data).toEqual({ id: 1, email: "d@x.io" });
  });

  it("targets the versioned API path", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, {}));
    await request("/auth/me");
    expect(fetchMock.mock.calls[0][0]).toBe("http://test.local/api/v1/auth/me");
  });

  it("returns undefined for 204", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(204, undefined));
    const data = await request<void>("/donor/matches/1/respond", {
      method: "POST",
      body: { accept: true },
    });
    expect(data).toBeUndefined();
  });

  it("throws ApiError carrying the backend error envelope", async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse(422, { error: { code: "validation_error", message: "bad" } }),
    );
    const err = await request("/requests", { method: "POST", body: {} }).catch(
      (e) => e,
    );
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(422);
    expect(err.code).toBe("validation_error");
    expect(err.message).toBe("bad");
  });

  it("attaches the bearer token when authenticated", async () => {
    (SecureStore as unknown as { __seed: (k: string, v: string) => void }).__seed(
      "donor-session",
      JSON.stringify(tokens),
    );
    await restoreTokens();
    fetchMock.mockResolvedValueOnce(mockResponse(200, {}));
    await request("/auth/me");
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer a1");
  });

  it("refreshes once on 401 then retries with the new token", async () => {
    (SecureStore as unknown as { __seed: (k: string, v: string) => void }).__seed(
      "donor-session",
      JSON.stringify(tokens),
    );
    await restoreTokens();
    fetchMock
      .mockResolvedValueOnce(mockResponse(401, { error: { code: "expired" } }))
      .mockResolvedValueOnce(
        mockResponse(200, { ...tokens, access_token: "a2" }),
      )
      .mockResolvedValueOnce(mockResponse(200, { ok: true }));

    const data = await request<{ ok: boolean }>("/auth/me");

    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // The refresh call hit /auth/refresh...
    expect(fetchMock.mock.calls[1][0]).toContain("/auth/refresh");
    // ...and the retried request carried the refreshed token.
    const retryInit = fetchMock.mock.calls[2][1] as RequestInit;
    expect(new Headers(retryInit.headers).get("Authorization")).toBe("Bearer a2");
  });
});

describe("login", () => {
  it("stores tokens and returns the user on a supported role", async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse(200, {
        user: { id: 1, email: "d@x.io", role: "donor", full_name: "D", onboarding_complete: true },
        tokens,
      }),
    );
    const user = await login("d@x.io", "pw");
    expect(user.role).toBe("donor");
    // Token should now be persisted in secure storage.
    const stored = await SecureStore.getItemAsync("donor-session");
    expect(stored).toContain("a1");
  });

  it("rejects a login whose account role is unsupported", async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse(200, {
        user: { id: 2, email: "x@x.io", role: "robot", full_name: "X", onboarding_complete: true },
        tokens,
      }),
    );
    await expect(login("x@x.io", "pw")).rejects.toThrow(/Unsupported/);
  });
});
