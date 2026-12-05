import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

// The owner's login (spec section 12): one password from ADMIN_PASSWORD, and a signed
// session cookie "<expiry>.<HMAC-SHA256(expiry, SESSION_SECRET)>". Server only.

export const SESSION_COOKIE = "admin";
export const SESSION_MAX_AGE_S = 30 * 24 * 60 * 60; // 30 days
export const LOGIN_LIMIT = 5; // failed logins per IP…
export const LOGIN_WINDOW_MS = 15 * 60 * 1000; // …per 15 minutes

type Env = Record<string, string | undefined>;

// Both secrets, or null when login isn't set up (password under 12 or secret under 32 characters).
export function authConfig(env: Env = process.env): { password: string; secret: string } | null {
  const password = env.ADMIN_PASSWORD ?? "";
  const secret = env.SESSION_SECRET ?? "";
  if (password.length < 12 || secret.length < 32) return null;
  return { password, secret };
}

const sha256 = (value: string) => createHash("sha256").update(value, "utf8").digest();

// Compares SHA-256 hashes in constant time, so neither the content nor the length leaks.
export function passwordMatches(input: string, expected: string): boolean {
  return timingSafeEqual(sha256(input), sha256(expected));
}

const signature = (expiresAt: number, secret: string) =>
  createHmac("sha256", secret).update(`admin-session:${expiresAt}`).digest("base64url");

// expiresAt is a Unix time in milliseconds.
export function signSession(expiresAt: number, secret: string): string {
  return `${expiresAt}.${signature(expiresAt, secret)}`;
}

export function verifySession(value: string | undefined, secret: string, now = Date.now()): boolean {
  if (!value) return false;
  const match = /^(\d{1,16})\.([A-Za-z0-9_-]+)$/.exec(value);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  if (expiresAt <= now) return false;
  const given = Buffer.from(match[2]);
  const expected = Buffer.from(signature(expiresAt, secret));
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function isAdmin(): Promise<boolean> {
  // Per request only: the check reads the clock (expiry), which Next.js won't allow
  // while prerendering (Cache Components).
  await connection();
  const config = authConfig();
  if (!config) return false;
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  return verifySession(value, config.secret);
}

// Every admin page and every admin server action calls this first.
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}
