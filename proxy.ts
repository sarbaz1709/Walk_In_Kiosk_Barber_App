import { NextResponse, type NextRequest } from "next/server";
import { isSetupKeyValid, KIOSK_COOKIE, KIOSK_COOKIE_MAX_AGE, kioskCookieValue } from "@/lib/kiosk-auth";

// GET /setup?key=<KIOSK_SECRET> registers this device as the kiosk (section 12).
// It shows the kiosk at that same address instead of redirecting, so a home-screen
// icon added from it keeps the key and re-registers on every launch.
export function proxy(request: NextRequest) {
  const key = request.nextUrl.searchParams.get("key");

  if (!isSetupKeyValid(key)) {
    return new NextResponse("Forbidden", {
      status: 403,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const response = NextResponse.rewrite(new URL("/", request.url));
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer"); // never pass the key on in a Referer
  response.cookies.set(KIOSK_COOKIE, kioskCookieValue(), {
    httpOnly: true,
    secure: true,
    sameSite: "strict",
    maxAge: KIOSK_COOKIE_MAX_AGE,
    path: "/",
  });
  return response;
}

export const config = {
  matcher: "/setup",
};
