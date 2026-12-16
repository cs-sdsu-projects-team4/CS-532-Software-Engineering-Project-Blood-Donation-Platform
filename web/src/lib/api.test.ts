import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  ApiError,
  apiFetch,
  setAuthTokenProvider,
  setTokenRefresher,
} from "./api";

// Builds a minimal Response-like object matching the subset apiFetch uses
// (status, ok, statusText, text()).
function mockResponse(
  status: number,
  body: string | object | null,
  statusText = "",
): Response {
  const text =
    body === null ? "" : typeof body === "string" ? body : JSON.stringify(body);
  return {
    status,
    ok: status >= 200 && status < 300,
    statusText,
    text: async () => text,
  } as Response;
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  // Reset the injected providers to a clean, unauthenticated baseline.
  setAuthTokenProvider(() => null);
  setTokenRefresher(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("apiFetch — happy paths", () => {
  it("parses and returns a JSON body on 200", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, { id: 7, name: "clinic" }));
    const data = await apiFetch<{ id: number; name: string }>("/clinics/7");
    expect(data).toEqual({ id: 7, name: "clinic" });
  });

  it("returns undefined for a 204 No Content", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(204, null));
    const data = await apiFetch<void>("/requests/1/cancel", { method: "POST" });
    expect(data).toBeUndefined();
  });

  it("prefixes the configured API base path", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, {}));
    await apiFetch("/auth/me");
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/me");
  });

  it("serialises a JSON body and sets Content-Type", async () => {
    fetchMock.mockResolvedValueOnce(mockResponse(200, {}));
    await apiFetch("/requests", { method: "POST", body: { units: 2 } });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(init.body).toBe(JSON.stringify({ units: 2 }));
    expect(new Headers(init.headers).get("Content-Type")).toBe(
      "application/json",
    );
  });
});

describe("apiFetch — error handling", () => {
  it("throws ApiError carrying the backend error envelope", async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse(422, { error: { code: "validation_error", message: "bad" } }),
    );
    await expect(apiFetch("/requests", { method: "POST", body: {} })).rejects.toMatchObject(
      {
        name: "ApiError",
        status: 422,
        code: "validation_error",
        message: "bad",
      },
    );
  });

  it("falls back to statusText when the body is not JSON", async () => {
    fetchMock.mockResolvedValueOnce(
      mockResponse(404, "404 page not found", "Not Found"),
    );
    const err = await apiFetch("/missing").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(404);
    expect(err.code).toBe("unknown");
    expect(err.message).toBe("Not Found");
  });
});

describe("apiFetch — authentication", () => {
  it("attaches a bearer token when a provider supplies one", async () => {
    setAuthTokenProvider(() => "token-abc");
    fetchMock.mockResolvedValueOnce(mockResponse(200, {}));
    await apiFetch("/auth/me");
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(init.headers).get("Authorization")).toBe(
      "Bearer token-abc",
    );
  });

  it("omits the Authorization header for auth:false requests", async () => {
    setAuthTokenProvider(() => "token-abc");
    fetchMock.mockResolvedValueOnce(mockResponse(200, {}));
    await apiFetch("/auth/login", { method: "POST", body: {}, auth: false });
    const init = fetchMock.mock.calls[0][1] as RequestInit;
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  });
});

describe("apiFetch — 401 refresh-and-retry", () => {
  it("refreshes once then retries and returns the retried body", async () => {
    const refresh = vi.fn(async () => true);
    setTokenRefresher(refresh);
    fetchMock
      .mockResolvedValueOnce(mockResponse(401, { error: { code: "expired" } }))
      .mockResolvedValueOnce(mockResponse(200, { ok: true }));

    const data = await apiFetch<{ ok: boolean }>("/auth/me");

    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(data).toEqual({ ok: true });
  });

  it("does not retry when the refresh fails, and surfaces the 401", async () => {
    const refresh = vi.fn(async () => false);
    setTokenRefresher(refresh);
    fetchMock.mockResolvedValueOnce(
      mockResponse(401, { error: { code: "expired", message: "nope" } }),
    );

    const err = await apiFetch("/auth/me").catch((e) => e);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(401);
  });

  it("never attempts a refresh for auth:false requests", async () => {
    const refresh = vi.fn(async () => true);
    setTokenRefresher(refresh);
    fetchMock.mockResolvedValueOnce(mockResponse(401, { error: { code: "bad" } }));

    await apiFetch("/auth/login", { method: "POST", body: {}, auth: false }).catch(
      () => undefined,
    );
    expect(refresh).not.toHaveBeenCalled();
  });
});
