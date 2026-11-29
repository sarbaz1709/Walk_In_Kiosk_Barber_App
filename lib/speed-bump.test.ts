import { beforeEach, describe, expect, it } from "vitest";
import { allowBooking, resetSpeedBump } from "@/lib/speed-bump";

const MINUTE = 60 * 1000;

describe("booking speed bump", () => {
  beforeEach(() => resetSpeedBump());

  it("allows 10 bookings in 10 minutes, then blocks", () => {
    for (let i = 0; i < 10; i++) expect(allowBooking(i * MINUTE * 0.5)).toBe(true);
    expect(allowBooking(5 * MINUTE)).toBe(false);
  });

  it("allows again once the oldest booking is 10 minutes old", () => {
    for (let i = 0; i < 10; i++) expect(allowBooking(i * MINUTE)).toBe(true);
    expect(allowBooking(9.9 * MINUTE)).toBe(false);
    expect(allowBooking(10 * MINUTE)).toBe(true);
  });
});
