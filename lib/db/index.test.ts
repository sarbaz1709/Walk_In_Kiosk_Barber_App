import { describe, expect, it, vi } from "vitest";
import { databaseIsUp } from "@/lib/db";

describe("database health check", () => {
  it("is up when the query succeeds", async () => {
    const query = vi.fn().mockResolvedValue({ rows: [{ "?column?": 1 }] });
    expect(await databaseIsUp(query)).toBe(true);
    expect(query).toHaveBeenCalledWith("select 1");
  });

  it("is down when the query fails, and logs only the error type", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const query = vi.fn().mockRejectedValue(new TypeError("password authentication failed"));
    expect(await databaseIsUp(query)).toBe(false);
    expect(log).toHaveBeenCalledWith("[db] health check failed: TypeError");
  });
});
