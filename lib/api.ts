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
