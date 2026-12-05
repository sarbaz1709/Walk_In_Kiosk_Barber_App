import { describe, expect, it } from "vitest";
import {
  availabilityQuery,
  bookingSchema,
  customerName,
  dayRangesError,
  formErrors,
  invalidFields,
  phone,
  serviceSchema,
  settingsSchema,
  STAFF_ERRORS,
  staffSchema,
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

describe("settingsSchema", () => {
  const form = {
    businessName: "  Northside Studio ",
    timezone: "America/Edmonton",
    contactPhone: "(403) 555-0100",
    bookingOpen: true,
    minNoticeMin: "60",
    maxDaysAhead: "30",
    stepMin: "15",
  };
  const failed = (change: Record<string, unknown>) => {
    const result = settingsSchema.safeParse({ ...form, ...change });
    return result.success ? [] : invalidFields(result.error);
  };

  it("turns the form into database values", () => {
    expect(settingsSchema.parse(form)).toEqual({
      businessName: "Northside Studio",
      timezone: "America/Edmonton",
      contactPhone: "+14035550100",
      bookingOpen: true,
      minNoticeMin: 60,
      maxDaysAhead: 30,
      stepMin: 15,
    });
  });

  it("allows an empty contact phone", () => {
    expect(settingsSchema.parse({ ...form, contactPhone: "" }).contactPhone).toBeNull();
  });

  it.each([
    [{ businessName: "   " }, "businessName"],
    [{ businessName: "x".repeat(61) }, "businessName"],
    [{ timezone: "Mars/Olympus" }, "timezone"],
    [{ contactPhone: "555-0100" }, "contactPhone"],
    [{ minNoticeMin: "-5" }, "minNoticeMin"],
    [{ minNoticeMin: "10081" }, "minNoticeMin"],
    [{ minNoticeMin: "1.5" }, "minNoticeMin"],
    [{ minNoticeMin: "" }, "minNoticeMin"],
    [{ maxDaysAhead: "0" }, "maxDaysAhead"],
    [{ maxDaysAhead: "366" }, "maxDaysAhead"],
    [{ stepMin: "7" }, "stepMin"],
    [{ bookingOpen: "on" }, "bookingOpen"],
  ])("rejects %j", (change, field) => {
    expect(failed(change)).toEqual([field]);
  });

  it("accepts the limits", () => {
    expect(failed({ minNoticeMin: "0", maxDaysAhead: "365", stepMin: "60" })).toEqual([]);
    expect(failed({ minNoticeMin: "10080", maxDaysAhead: "1", stepMin: "5" })).toEqual([]);
  });
});

describe("serviceSchema", () => {
  const form = {
    name: "Skin fade",
    durationMin: "45",
    price: "45",
    bufferMin: "0",
    staffIds: [STAFF],
    active: true,
  };
  const failed = (change: Record<string, unknown>) => {
    const result = serviceSchema.safeParse({ ...form, ...change });
    return result.success ? [] : invalidFields(result.error);
  };

  it("turns the form into database values", () => {
    expect(serviceSchema.parse(form)).toEqual({
      ...form,
      durationMin: 45,
      price: 4500,
      bufferMin: 0,
    });
  });

  it.each([
    ["45", 4500],
    ["12.5", 1250],
    ["12.50", 1250],
    ["$19.99", 1999],
    ["0", 0],
    ["10,000", 1000000],
    ["", null],
  ])("reads price %j as %j", (price, cents) => {
    expect(serviceSchema.parse({ ...form, price }).price).toBe(cents);
  });

  it.each([
    [{ name: "" }, "name"],
    [{ durationMin: "4" }, "durationMin"],
    [{ durationMin: "481" }, "durationMin"],
    [{ price: "12.345" }, "price"],
    [{ price: "10000.01" }, "price"],
    [{ price: "free" }, "price"],
    [{ bufferMin: "121" }, "bufferMin"],
    [{ staffIds: ["alex"] }, "staffIds"],
  ])("rejects %j", (change, field) => {
    expect(failed(change)).toEqual([field]);
  });
});

describe("dayRangesError", () => {
  const r = (startTime: string, endTime: string) => ({ startTime, endTime });

  it("accepts no ranges, one, or several that don't overlap (touching is fine)", () => {
    expect(dayRangesError([])).toBeNull();
    expect(dayRangesError([r("09:00", "17:00")])).toBeNull();
    expect(dayRangesError([r("14:00", "18:00"), r("10:00", "14:00")])).toBeNull();
  });

  it("rejects a range that doesn't start before it ends", () => {
    expect(dayRangesError([r("13:00", "10:00")])).toBe("Each range must start before it ends.");
    expect(dayRangesError([r("10:00", "10:00")])).toBe("Each range must start before it ends.");
  });

  it("rejects overlapping ranges", () => {
    expect(dayRangesError([r("10:00", "13:00"), r("12:30", "18:00")])).toBe(
      "Ranges on the same day can't overlap.",
    );
  });

  it("rejects times that aren't HH:mm", () => {
    expect(dayRangesError([r("9:00", "17:00")])).toBe("Enter times like 09:00.");
    expect(dayRangesError([r("09:00", "24:00")])).toBe("Enter times like 09:00.");
  });
});

describe("staffSchema", () => {
  const form = {
    name: "Alex",
    active: true,
    serviceIds: [SERVICE],
    hours: [
      { weekday: 1, startTime: "09:00", endTime: "12:00" },
      { weekday: 1, startTime: "13:00", endTime: "17:00" },
    ],
  };

  it("accepts a valid staff member", () => {
    expect(staffSchema.safeParse(form).success).toBe(true);
  });

  it("reports hours problems per weekday, with their own message", () => {
    const result = staffSchema.safeParse({
      ...form,
      name: "",
      hours: [
        ...form.hours,
        { weekday: 3, startTime: "18:00", endTime: "10:00" },
        { weekday: 1, startTime: "11:00", endTime: "14:00" },
      ],
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(formErrors(result.error, STAFF_ERRORS)).toEqual({
      name: "Enter a name of up to 40 characters.",
      "hours.1": "Ranges on the same day can't overlap.",
      "hours.3": "Each range must start before it ends.",
    });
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
  it.each([
    "Carlos",
    "Carlos Mendes",
    "Mary-Jo",
    "O'Neil",
    "O’Neil",
    "José",
    "Zoë",
    "J. R. Smith",
    "A",
  ])("accepts %s", (name) => {
    expect(customerName.safeParse(name).success).toBe(true);
  });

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
