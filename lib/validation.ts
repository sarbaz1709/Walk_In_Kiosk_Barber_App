import { z } from "zod";

// True for a real IANA time zone name such as "America/Edmonton".
function isTimeZone(zone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return zone.length > 0;
  } catch {
    return false;
  }
}

// Field rules shared by the public booking page and the admin (spec section 3).

// Letters in any language, spaces, hyphens, apostrophes and periods; starts with a letter.
const NAME = /^\p{L}[\p{L} .'’-]*$/u;

export const customerName = z.string().trim().min(1).max(60).regex(NAME);

// 10 digits, stored as +1XXXXXXXXXX.
export const phone = z
  .string()
  .regex(/^\d{10}$/)
  .transform((digits) => `+1${digits}`);

const staffChoice = z.union([z.literal("any"), z.uuid()]);

// POST /api/book (spec section 9.1). Whether the service and staff exist, and whether
// the time is free, is checked against the database in lib/booking.ts.
export const bookingSchema = z.object({
  service: z.uuid(),
  staff: staffChoice,
  start: z.iso.datetime({ offset: true }),
  name: customerName,
  phone,
});

export type BookingRequest = z.infer<typeof bookingSchema>;

// GET /api/availability?service=…&staff=…
export const availabilityQuery = z.object({
  service: z.uuid(),
  staff: staffChoice,
});

// A whole number typed into a form field, from min to max.
const wholeNumber = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

// Admin Settings (spec section 3.2). Form values arrive as strings, booleans for checkboxes.
export const settingsSchema = z.object({
  businessName: z.string().trim().min(1).max(60),
  timezone: z.string().refine(isTimeZone),
  contactPhone: z
    .string()
    .transform((value) => value.replace(/\D/g, ""))
    .refine((digits) => digits === "" || digits.length === 10)
    .transform((digits) => (digits ? `+1${digits}` : null)),
  bookingOpen: z.boolean(),
  minNoticeMin: wholeNumber(0, 10_080),
  maxDaysAhead: wholeNumber(1, 365),
  stepMin: z
    .string()
    .refine((value) => ["5", "10", "15", "20", "30", "60"].includes(value))
    .transform(Number),
});

export type SettingsField = keyof z.input<typeof settingsSchema>;

// Shown under the field when Save is refused.
export const SETTINGS_ERRORS: Record<SettingsField, string> = {
  businessName: "Enter a name of up to 60 characters.",
  timezone: "Pick a time zone from the list.",
  contactPhone: "Enter 10 digits, or leave it empty.",
  bookingOpen: "Something went wrong. Please try again.",
  minNoticeMin: "Enter a whole number from 0 to 10,080.",
  maxDaysAhead: "Enter a whole number from 1 to 365.",
  stepMin: "Pick one of the options.",
};

// The names of the fields that failed, e.g. ["name", "phone"].
export function invalidFields(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((issue) => String(issue.path[0] ?? "body")))];
}
