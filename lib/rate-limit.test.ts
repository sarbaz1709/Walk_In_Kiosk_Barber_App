import { beforeEach, describe, expect, it } from "vitest";
import { allow, resetRateLimits } from "@/lib/rate-limit";

const MINUTE = 60 * 1000;
const WINDOW = 10 * MINUTE;

describe("rate limit", () => {
  beforeEach(() => resetRateLimits());

  it("allows the limit, then blocks", () => {
    for (let i = 0; i < 5; i++) expect(allow("ip-1", 5, WINDOW, i * MINUTE)).toBe(true);
    expect(allow("ip-1", 5, WINDOW, 5 * MINUTE)).toBe(false);
  });

  it("allows again once the oldest attempt leaves the window", () => {
    for (let i = 0; i < 5; i++) expect(allow("ip-1", 5, WINDOW, i * MINUTE)).toBe(true);
    expect(allow("ip-1", 5, WINDOW, 9.9 * MINUTE)).toBe(false);
    expect(allow("ip-1", 5, WINDOW, 10 * MINUTE)).toBe(true);
  });

  it("does not count blocked attempts", () => {
    for (let i = 0; i < 5; i++) allow("ip-1", 5, WINDOW, 0);
    for (let i = 0; i < 20; i++) expect(allow("ip-1", 5, WINDOW, 5 * MINUTE)).toBe(false);
    expect(allow("ip-1", 5, WINDOW, 10 * MINUTE)).toBe(true);
  });

  it("counts each key separately", () => {
    for (let i = 0; i < 5; i++) allow("ip-1", 5, WINDOW, 0);
    expect(allow("ip-1", 5, WINDOW, 0)).toBe(false);
    expect(allow("ip-2", 5, WINDOW, 0)).toBe(true);
  });
});
