import { describe, expect, it } from "vitest";

import { formatDateTime } from "./format";

describe("formatDateTime", () => {
  it("returns an em dash for null", () => {
    expect(formatDateTime(null)).toBe("—");
  });

  it("returns an em dash for an empty string", () => {
    // Empty string is falsy, so it is treated as 'absent'.
    expect(formatDateTime("")).toBe("—");
  });

  it("returns the original string when the value is not a valid date", () => {
    expect(formatDateTime("not-a-date")).toBe("not-a-date");
  });

  it("formats a valid RFC3339 timestamp into a non-empty localized string", () => {
    const out = formatDateTime("2026-01-02T15:04:05Z");
    expect(out).not.toBe("—");
    expect(out).not.toBe("2026-01-02T15:04:05Z");
    expect(out.length).toBeGreaterThan(0);
  });

  it("produces a stable value for the same input", () => {
    const iso = "2026-06-15T09:30:00Z";
    expect(formatDateTime(iso)).toBe(formatDateTime(iso));
  });
});
