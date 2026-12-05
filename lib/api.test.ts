import { afterEach, describe, expect, it, vi } from "vitest";
import { clientIp, serverError } from "@/lib/api";

afterEach(() => vi.restoreAllMocks());

describe("serverError", () => {
  it("logs the error class and database code, never the message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    class DrizzleQueryError extends Error {}
    const error = new DrizzleQueryError("Failed query ... params: Carlos,+14035550123", {
      cause: Object.assign(new Error("duplicate key"), { code: "23505" }),
    });

    const response = serverError("POST /api/book", error);

    expect(log).toHaveBeenCalledWith("[api] POST /api/book failed: DrizzleQueryError (23505)");
    expect(JSON.stringify(log.mock.calls)).not.toContain("Carlos");
    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ error: "SERVER" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});

describe("clientIp", () => {
  it("takes the first x-forwarded-for address", () => {
    const request = new Request("http://x", { headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" } });
    expect(clientIp(request)).toBe("203.0.113.7");
    expect(clientIp(new Request("http://x"))).toBe("unknown");
  });
});
