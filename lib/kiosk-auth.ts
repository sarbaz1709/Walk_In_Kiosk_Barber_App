import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { apiError } from "@/lib/api";

export const KIOSK_COOKIE = "kiosk";
export const KIOSK_COOKIE_MAX_AGE = 400 * 24 * 60 * 60; // 400 days, in seconds

// The cookie holds an HMAC of this fixed string, so it never contains the secret itself.
const COOKIE_MESSAGE = "walk-in-kiosk";

function secret(): string | undefined {
  return process.env.KIOSK_SECRET || undefined;
}

// Hashing both sides first gives equal-length buffers, so the comparison
// leaks neither the content nor the length of the expected value.
function safeEqual(a: string, b: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(a), digest(b));
}

export function kioskCookieValue(): string {
  const key = secret();
  if (!key) throw new Error("KIOSK_SECRET is not set");
  return createHmac("sha256", key).update(COOKIE_MESSAGE).digest("hex");
}

// Fails closed: with no KIOSK_SECRET, no key is ever accepted.
export function isSetupKeyValid(key: string | null): boolean {
  const expected = secret();
  return Boolean(expected && key && safeEqual(key, expected));
}

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [rawName, ...rest] = part.split("=");
    if (rawName.trim() === name) return rest.join("=").trim();
  }
  return undefined;
}

export function isKiosk(request: Request): boolean {
  if (!secret()) return false;
  const value = readCookie(request, KIOSK_COOKIE);
  return Boolean(value && safeEqual(value, kioskCookieValue()));
}

// Returns a 403 response for anything but the registered iPad, or null if it may continue.
export function requireKiosk(request: Request): Response | null {
  if (isKiosk(request)) return null;
  return apiError(403, "NOT_A_KIOSK", "Request is not from the registered kiosk");
}
