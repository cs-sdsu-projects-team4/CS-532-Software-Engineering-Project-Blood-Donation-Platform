import { describe, expect, it } from "vitest";

import { inCooldown, isExpired, withinBookingWindow } from "./booking-rules";

// Fixed reference instant so the relative-time logic is deterministic.
const NOW = Date.parse("2026-06-15T12:00:00Z");
const hours = (n: number) => NOW + n * 3600_000;
const iso = (ms: number) => new Date(ms).toISOString();

describe("isExpired", () => {
  it("is false when there is no deadline", () => {
    expect(isExpired(null, NOW)).toBe(false);
  });

  it("is false for a deadline in the future", () => {
    expect(isExpired(iso(hours(1)), NOW)).toBe(false);
  });

  it("is true for a deadline in the past", () => {
    expect(isExpired(iso(hours(-1)), NOW)).toBe(true);
  });

  it("treats a deadline exactly at now as expired", () => {
    expect(isExpired(iso(NOW), NOW)).toBe(true);
  });
});

describe("withinBookingWindow", () => {
  it("rejects a time in the past", () => {
    expect(withinBookingWindow(new Date(hours(-1)), null, NOW)).toBe(false);
  });

  it("accepts a future time when there is no deadline", () => {
    expect(withinBookingWindow(new Date(hours(2)), null, NOW)).toBe(true);
  });

  it("accepts a future time before the deadline", () => {
    expect(withinBookingWindow(new Date(hours(2)), iso(hours(5)), NOW)).toBe(true);
  });

  it("rejects a time after the deadline", () => {
    expect(withinBookingWindow(new Date(hours(6)), iso(hours(5)), NOW)).toBe(false);
  });

  it("rejects an invalid date", () => {
    expect(withinBookingWindow(new Date("nonsense"), null, NOW)).toBe(false);
  });
});

describe("inCooldown (56-day post-donation window)", () => {
  it("is false when there is no last-donation date", () => {
    expect(inCooldown(null, NOW)).toBe(false);
  });

  it("is true shortly after a donation", () => {
    // Donated 10 days ago → still inside the 56-day window.
    const tenDaysAgo = iso(NOW - 10 * 86_400_000).slice(0, 10);
    expect(inCooldown(tenDaysAgo, NOW)).toBe(true);
  });

  it("is false well after 56 days have passed", () => {
    // Donated 100 days ago → window has elapsed.
    const longAgo = iso(NOW - 100 * 86_400_000).slice(0, 10);
    expect(inCooldown(longAgo, NOW)).toBe(false);
  });
});
