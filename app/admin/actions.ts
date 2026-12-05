"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  authConfig,
  LOGIN_LIMIT,
  LOGIN_WINDOW_MS,
  passwordMatches,
  requireAdmin,
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
  signSession,
} from "@/lib/admin-auth";
import { ipFromHeaders } from "@/lib/api";
import { isLimited, record } from "@/lib/rate-limit";

export type LoginState = { error?: string };

// Owner login (spec sections 3.2 and 12). At most 5 failed tries per IP per 15 minutes.
export async function login(_previous: LoginState, form: FormData): Promise<LoginState> {
  const config = authConfig();
  if (!config) {
    console.error("[admin] login is not set up: ADMIN_PASSWORD (12+ chars) and SESSION_SECRET (32+ chars) are required");
    return { error: "Login isn't set up yet." };
  }

  const requestHeaders = await headers();
  const key = `login:${ipFromHeaders(requestHeaders)}`;
  if (isLimited(key, LOGIN_LIMIT, LOGIN_WINDOW_MS)) {
    return { error: "Too many tries. Please wait 15 minutes." };
  }

  const password = form.get("password");
  if (typeof password !== "string" || !passwordMatches(password, config.password)) {
    record(key);
    return { error: "Wrong password." };
  }

  (await cookies()).set(SESSION_COOKIE, signSession(Date.now() + SESSION_MAX_AGE_S * 1000, config.secret), {
    httpOnly: true,
    // HTTPS everywhere it's deployed; plain http only in local development.
    secure: requestHeaders.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/admin",
    maxAge: SESSION_MAX_AGE_S,
  });
  redirect("/admin");
}

export async function logout() {
  await requireAdmin();
  (await cookies()).delete({ name: SESSION_COOKIE, path: "/admin" });
  redirect("/admin/login");
}
