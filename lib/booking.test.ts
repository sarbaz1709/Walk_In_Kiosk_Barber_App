import { describe, expect, it } from "vitest";
import { isOverlapError } from "@/lib/booking";

describe("isOverlapError", () => {
  it("spots Postgres error 23P01 on the error itself", () => {
    expect(isOverlapError(Object.assign(new Error("x"), { code: "23P01" }))).toBe(true);
  });

  it("spots it on error.cause, where Drizzle puts the driver's error", () => {
    const driverError = Object.assign(new Error("conflicting key value"), { code: "23P01" });
    expect(isOverlapError(new Error("Failed query", { cause: driverError }))).toBe(true);
  });

  it("ignores other errors", () => {
    expect(isOverlapError(Object.assign(new Error("x"), { code: "23505" }))).toBe(false);
    expect(isOverlapError(new Error("x", { cause: { code: "23514" } }))).toBe(false);
    expect(isOverlapError(new Error("x"))).toBe(false);
    expect(isOverlapError("23P01")).toBe(false);
    expect(isOverlapError(null)).toBe(false);
  });
});
