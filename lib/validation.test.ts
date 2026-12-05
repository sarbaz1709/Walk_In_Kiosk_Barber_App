import { describe, expect, it } from "vitest";
import { customerName, phone } from "./validation";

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
