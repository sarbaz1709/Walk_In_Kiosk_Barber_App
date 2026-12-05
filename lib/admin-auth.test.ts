import { describe, expect, it } from "vitest";
import { authConfig, passwordMatches, signSession, verifySession } from "@/lib/admin-auth";

const SECRET = "a".repeat(64);
const NOW = Date.UTC(2026, 11, 5, 20, 0, 0);
const DAY = 24 * 60 * 60 * 1000;

describe("session cookie", () => {
  const value = signSession(NOW + 30 * DAY, SECRET);

  it("signs as <expiry>.<signature> and verifies", () => {
    expect(value).toMatch(/^\d+\.[A-Za-z0-9_-]{43}$/);
    expect(verifySession(value, SECRET, NOW)).toBe(true);
  });

  it("expires", () => {
    expect(verifySession(value, SECRET, NOW + 30 * DAY - 1)).toBe(true);
    expect(verifySession(value, SECRET, NOW + 30 * DAY)).toBe(false);
  });

  it("rejects a changed expiry (tampering)", () => {
    const [, signature] = value.split(".");
    expect(verifySession(`${NOW + 365 * DAY}.${signature}`, SECRET, NOW)).toBe(false);
  });

  it("rejects a changed signature", () => {
    const flipped = value.slice(0, -1) + (value.endsWith("A") ? "B" : "A");
    expect(verifySession(flipped, SECRET, NOW)).toBe(false);
  });

  it("rejects a cookie signed with another secret (e.g. after SESSION_SECRET changes)", () => {
    expect(verifySession(signSession(NOW + DAY, "b".repeat(64)), SECRET, NOW)).toBe(false);
  });

  it.each([undefined, "", "abc", "123", ".sig", "123.", "12.ab.cd", "-5.abc", "1e20.abc"])(
    "rejects malformed value %j",
    (bad) => {
      expect(verifySession(bad, SECRET, NOW)).toBe(false);
    },
  );
});

describe("password", () => {
  it("matches only the exact password", () => {
    expect(passwordMatches("correct horse battery", "correct horse battery")).toBe(true);
    expect(passwordMatches("correct horse batter", "correct horse battery")).toBe(false);
    expect(passwordMatches("", "correct horse battery")).toBe(false);
    expect(passwordMatches("Correct horse battery", "correct horse battery")).toBe(false);
  });
});

describe("authConfig", () => {
  it("needs a 12+ character password and a 32+ character secret", () => {
    expect(authConfig({ ADMIN_PASSWORD: "x".repeat(12), SESSION_SECRET: SECRET })).toEqual({
      password: "x".repeat(12),
      secret: SECRET,
    });
    expect(authConfig({ ADMIN_PASSWORD: "x".repeat(11), SESSION_SECRET: SECRET })).toBeNull();
    expect(authConfig({ ADMIN_PASSWORD: "x".repeat(12), SESSION_SECRET: "short" })).toBeNull();
    expect(authConfig({})).toBeNull();
  });
});
