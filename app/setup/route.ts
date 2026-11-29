import { NextResponse } from "next/server";
import { isSetupKeyValid, KIOSK_COOKIE, KIOSK_COOKIE_MAX_AGE, kioskCookieValue } from "@/lib/kiosk-auth";

// GET /setup?key=<KIOSK_SECRET> registers this device as the kiosk (section 12).
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key");

  if (!isSetupKeyValid(key)) {
    return new Response("Forbidden", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const response = NextResponse.redirect(new URL("/", request.url));
  response.headers.set("Cache-Control", "no-store");
  response.cookies.set(KIOSK_COOKIE, kioskCookieValue(), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    maxAge: KIOSK_COOKIE_MAX_AGE,
    path: "/",
  });
  return response;
}
