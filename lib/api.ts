// Every API response is JSON and never cached (spec section 9.1).
export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// { error: "<CODE>", message: "<for logs, never shown to customers>", ...extra }
export function apiError(
  status: number,
  error: string,
  message: string,
  extra: Record<string, unknown> = {},
) {
  return json({ error, message, ...extra }, status);
}

// Unexpected failures: logs only the route, the error's class and the Postgres error
// code, never the message. Drizzle's DrizzleQueryError message contains the query's
// parameters, i.e. customer names and phone numbers. Answers 500 SERVER.
export function serverError(route: string, error: unknown) {
  const type = error instanceof Error ? error.constructor.name : "UnknownError";
  const cause = error instanceof Error ? error.cause : undefined;
  const code =
    typeof cause === "object" && cause !== null && "code" in cause && typeof cause.code === "string"
      ? ` (${cause.code})`
      : "";
  console.error(`[api] ${route} failed: ${type}${code}`);
  return apiError(500, "SERVER", "Unexpected server error");
}

// The caller's IP for rate limits. On Vercel the first x-forwarded-for entry is the client.
export function ipFromHeaders(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
}

export function clientIp(request: Request) {
  return ipFromHeaders(request.headers);
}
