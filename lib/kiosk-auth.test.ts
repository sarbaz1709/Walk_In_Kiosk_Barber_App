import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { isKiosk, isSetupKeyValid, kioskCookieValue, requireKiosk } from "@/lib/kiosk-auth";

const SECRET = "a".repeat(64);

function requestWithCookie(cookie?: string) {
  return new Request("https://kiosk.test/api/status", {
    headers: cookie ? { cookie } : {},
  });
}

describe("kiosk auth", () => {
  beforeEach(() => {
    process.env.KIOSK_SECRET = SECRET;
  });
  afterEach(() => {
    delete process.env.KIOSK_SECRET;
  });

  it("accepts only the exact setup key", () => {
    expect(isSetupKeyValid(SECRET)).toBe(true);
    expect(isSetupKeyValid(SECRET.slice(1))).toBe(false);
    expect(isSetupKeyValid("wrong")).toBe(false);
    expect(isSetupKeyValid("")).toBe(false);
    expect(isSetupKeyValid(null)).toBe(false);
  });

  it("never puts the secret itself in the cookie", () => {
    expect(kioskCookieValue()).not.toContain(SECRET);
    expect(kioskCookieValue()).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepts the signed cookie, also among other cookies", () => {
    expect(isKiosk(requestWithCookie(`kiosk=${kioskCookieValue()}`))).toBe(true);
    expect(isKiosk(requestWithCookie(`theme=dark; kiosk=${kioskCookieValue()}`))).toBe(true);
  });

  it("rejects a missing, wrong or old cookie", () => {
    const oldCookie = kioskCookieValue();
    expect(isKiosk(requestWithCookie())).toBe(false);
    expect(isKiosk(requestWithCookie("kiosk=nope"))).toBe(false);
    expect(isKiosk(requestWithCookie(`notkiosk=${oldCookie}`))).toBe(false);

    process.env.KIOSK_SECRET = "b".repeat(64); // secret rotated after a lost iPad
    expect(isKiosk(requestWithCookie(`kiosk=${oldCookie}`))).toBe(false);
  });

  it("fails closed when KIOSK_SECRET is not set", () => {
    const cookie = `kiosk=${kioskCookieValue()}`;
    delete process.env.KIOSK_SECRET;
    expect(isSetupKeyValid("")).toBe(false);
    expect(isKiosk(requestWithCookie(cookie))).toBe(false);
  });

  it("answers 403 NOT_A_KIOSK for other devices", async () => {
    const response = requireKiosk(requestWithCookie());
    expect(response?.status).toBe(403);
    expect(await response?.json()).toMatchObject({ error: "NOT_A_KIOSK" });
    expect(requireKiosk(requestWithCookie(`kiosk=${kioskCookieValue()}`))).toBeNull();
  });
});
