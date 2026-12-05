import { describe, expect, it } from "vitest";
import {
  availabilityQuery,
  bookingSchema,
  customerName,
  invalidFields,
  phone,
} from "./validation";

const SERVICE = "0f8b6c1e-3a4d-4e5f-8a9b-1c2d3e4f5a6b";
const STAFF = "7d1e2f3a-4b5c-4d6e-9f0a-1b2c3d4e5f6a";

const valid = {
  service: SERVICE,
  staff: "any",
  start: "2026-12-08T14:15:00-06:00",
  name: "Carlos Mendes",
  phone: "4035550123",
};

function rejected(input: unknown) {
  const result = bookingSchema.safeParse(input);
  return result.success ? [] : invalidFields(result.error);
}

describe("bookingSchema", () => {
  it("accepts a valid booking and stores the phone as +1XXXXXXXXXX", () => {
    const result = bookingSchema.parse(valid);
    expect(result.phone).toBe("+14035550123");
    expect(result.name).toBe("Carlos Mendes");
  });

  it("accepts a specific staff member or any", () => {
    expect(rejected({ ...valid, staff: STAFF })).toEqual([]);
    expect(rejected({ ...valid, staff: "anyone" })).toEqual(["staff"]);
  });

  it("reports every missing field", () => {
    expect(rejected({})).toEqual(["service", "staff", "start", "name", "phone"]);
  });

  it("rejects input that isn't an object", () => {
    expect(rejected(null)).toEqual(["body"]);
  });

  it.each([
    ["not a uuid", { service: "skin-fade" }, "service"],
    ["no offset", { start: "2026-12-08T14:15:00" }, "start"],
    ["a date only", { start: "2026-12-08" }, "start"],
    ["not a time", { start: "soon" }, "start"],
    ["a bad name", { name: "C4rlos" }, "name"],
    ["a formatted phone", { phone: "(403) 555-0123" }, "phone"],
  ])("rejects %s", (_label, change, field) => {
    expect(rejected({ ...valid, ...change })).toEqual([field]);
  });

  it("accepts a UTC start", () => {
    expect(rejected({ ...valid, start: "2026-12-08T20:15:00Z" })).toEqual([]);
  });
});

describe("availabilityQuery", () => {
  it("needs a service id and a staff choice", () => {
    expect(availabilityQuery.safeParse({ service: SERVICE, staff: "any" }).success).toBe(true);
    expect(availabilityQuery.safeParse({ service: SERVICE }).success).toBe(false);
    expect(availabilityQuery.safeParse({ service: "x", staff: "any" }).success).toBe(false);
  });
});

describe("customer name", () => {
  it.each(["Carlos", "Carlos Mendes", "Mary-Jo", "O'Neil", "O’Neil", "José", "Zoë", "J. R. Smith", "A"])(
    "accepts %s",
    (name) => {
      expect(customerName.safeParse(name).success).toBe(true);
    },
  );

  it("trims surrounding spaces", () => {
    expect(customerName.parse("  Ana  ")).toBe("Ana");
  });

  it("accepts 60 characters", () => {
    expect(customerName.safeParse("a".repeat(60)).success).toBe(true);
  });

  it.each([
    ["empty", ""],
    ["only spaces", "   "],
    ["61 characters", "a".repeat(61)],
    ["a digit", "C4rlos"],
    ["a symbol", "Carlos!"],
    ["an emoji", "Carlos😀"],
    ["a leading hyphen", "-Carlos"],
    ["a leading period", ".Carlos"],
    ["a number instead of text", 42],
  ])("rejects %s", (_label, name) => {
    expect(customerName.safeParse(name).success).toBe(false);
  });
});

describe("phone", () => {
  it("converts 10 digits to +1XXXXXXXXXX", () => {
    expect(phone.parse("4035550123")).toBe("+14035550123");
  });

  it.each([
    ["9 digits", "403555012"],
    ["11 digits", "14035550123"],
    ["formatting", "(403) 555-0123"],
    ["a country code", "+14035550123"],
    ["letters", "403555012a"],
    ["empty", ""],
    ["a number instead of text", 4035550123],
  ])("rejects %s", (_label, value) => {
    expect(phone.safeParse(value).success).toBe(false);
  });
});
