import { describe, expect, it } from "vitest";
import {
  contactLine,
  durationLabel,
  firstName,
  phoneLabel,
  priceLabel,
  typedPhone,
} from "@/lib/format";

describe("priceLabel", () => {
  it.each([
    [4500, "$45"],
    [1250, "$12.50"],
    [1205, "$12.05"],
    [0, "$0"],
    [1000000, "$10,000"],
  ])("%i cents → %s", (cents, label) => {
    expect(priceLabel(cents)).toBe(label);
  });

  it("returns null when there's no price", () => {
    expect(priceLabel(null)).toBeNull();
  });
});

describe("durationLabel", () => {
  it.each([
    [5, "5 min"],
    [45, "45 min"],
    [60, "1 hr"],
    [90, "1 hr 30 min"],
    [120, "2 hr"],
    [125, "2 hr 5 min"],
  ])("%i → %s", (minutes, label) => {
    expect(durationLabel(minutes)).toBe(label);
  });
});

describe("phone and names", () => {
  it("formats stored and typed phone numbers", () => {
    expect(phoneLabel("+14035550123")).toBe("(403) 555-0123");
    expect(phoneLabel("4035550123")).toBe("(403) 555-0123");
  });

  it.each([
    ["", ""],
    ["4", "(4"],
    ["403", "(403"],
    ["4035", "(403) 5"],
    ["403555", "(403) 555"],
    ["4035550", "(403) 555-0"],
    ["4035550123", "(403) 555-0123"],
    ["(403) 555-01234567", "(403) 555-0123"],
    ["403-555-0123", "(403) 555-0123"],
    ["(403) ", "(403"], // backspace over ") " leaves the digits alone
  ])("formats %j as typed → %j", (value, display) => {
    expect(typedPhone(value).display).toBe(display);
  });

  it("keeps only the digits for the API", () => {
    expect(typedPhone("(403) 555-0123").digits).toBe("4035550123");
  });

  it("builds the contact line", () => {
    expect(contactLine("(403) 555-0100")).toBe("Questions? Call (403) 555-0100.");
    expect(contactLine(null)).toBe("Please contact us.");
  });

  it("takes the first word of a name", () => {
    expect(firstName("Carlos Mendes")).toBe("Carlos");
    expect(firstName("  Ana  ")).toBe("Ana");
    expect(firstName("Mary-Jo O'Neil")).toBe("Mary-Jo");
  });
});
