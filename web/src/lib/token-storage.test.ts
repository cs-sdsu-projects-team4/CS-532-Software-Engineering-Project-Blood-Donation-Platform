import { beforeEach, describe, expect, it } from "vitest";

import { clearTokens, loadTokens, saveTokens } from "./token-storage";
import type { TokenPair } from "../types/auth";

const sample: TokenPair = {
  access_token: "access-123",
  refresh_token: "refresh-456",
  token_type: "Bearer",
  expires_in: 900,
};

describe("token-storage", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("returns null when nothing is stored", () => {
    expect(loadTokens()).toBeNull();
  });

  it("round-trips a saved token pair", () => {
    saveTokens(sample);
    expect(loadTokens()).toEqual(sample);
  });

  it("clears stored tokens", () => {
    saveTokens(sample);
    clearTokens();
    expect(loadTokens()).toBeNull();
  });

  it("drops and recovers from a corrupt stored value", () => {
    localStorage.setItem("bd.auth.tokens", "{not valid json");
    expect(loadTokens()).toBeNull();
    // The corrupt entry should have been removed so later reads stay clean.
    expect(localStorage.getItem("bd.auth.tokens")).toBeNull();
  });
});
