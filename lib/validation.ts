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
  z.string().trim().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(min).max(max));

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

// Admin "Edit service" (spec section 3.2).
export const serviceSchema = z.object({
  name: z.string().trim().min(1).max(60),
  durationMin: wholeNumber(5, 480),
  // "45", "12.5", "$12.50" or empty (no price shown) → cents or null.
  price: z
    .string()
    .transform((value) => value.replace(/[$,\s]/g, ""))
    .refine((value) => value === "" || /^\d{1,5}(\.\d{1,2})?$/.test(value))
    .transform((value) => (value === "" ? null : Math.round(Number(value) * 100)))
    .refine((cents) => cents === null || cents <= 1_000_000),
  bufferMin: wholeNumber(0, 120),
  staffIds: z.array(z.uuid()),
  active: z.boolean(),
});

export type ServiceField = keyof z.input<typeof serviceSchema>;

export const SERVICE_ERRORS: Record<ServiceField, string> = {
  name: "Enter a name of up to 60 characters.",
  durationMin: "Enter a whole number of minutes from 5 to 480.",
  price: "Enter an amount from 0 to 10,000, or leave it empty.",
  bufferMin: "Enter a whole number of minutes from 0 to 120.",
  staffIds: "Pick staff from the list.",
  active: "Something went wrong. Please try again.",
};

// One day's working ranges must each start before they end and must not overlap
// (spec section 3.2). Returns the message to show, or null when they're fine.
export function dayRangesError(ranges: { startTime: string; endTime: string }[]): string | null {
  const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (ranges.some((r) => !TIME.test(r.startTime) || !TIME.test(r.endTime))) {
    return "Enter times like 09:00.";
  }
  if (ranges.some((r) => r.startTime >= r.endTime)) return "Each range must start before it ends.";
  const sorted = [...ranges].sort((a, b) => a.startTime.localeCompare(b.startTime));
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].startTime < sorted[i - 1].endTime) return "Ranges on the same day can't overlap.";
  }
  return null;
}

// Admin "Edit staff member" (spec section 3.2). Errors for weekly hours come back
// per weekday, as "hours.1" (Monday) … "hours.7" (Sunday).
export const staffSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    active: z.boolean(),
    serviceIds: z.array(z.uuid()),
    hours: z
      .array(
        z.object({
          weekday: z.number().int().min(1).max(7),
          startTime: z.string(),
          endTime: z.string(),
        }),
      )
      .max(70),
  })
  .superRefine((staff, ctx) => {
    for (let weekday = 1; weekday <= 7; weekday++) {
      const error = dayRangesError(staff.hours.filter((h) => h.weekday === weekday));
      if (error) ctx.addIssue({ code: "custom", path: ["hours", String(weekday)], message: error });
    }
  });

export type StaffInput = z.input<typeof staffSchema>;

export const STAFF_ERRORS = {
  name: "Enter a name of up to 40 characters.",
  active: "Something went wrong. Please try again.",
  serviceIds: "Pick services from the list.",
  hours: "Something went wrong. Please try again.",
};

// Admin "Time off" (spec 3.2). Dates and times are in the business's zone; the action
// turns them into moments and checks that To is after From.
export const timeOffSchema = z.object({
  staffId: z.union([z.literal("everyone"), z.uuid()]),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  fromTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  note: z.string().trim().max(60),
});

export const TIME_OFF_ERRORS = {
  staffId: "Pick who from the list.",
  fromDate: "Pick a start date.",
  fromTime: "Pick a start time.",
  toDate: "Pick an end date.",
  toTime: "Pick an end time.",
  note: "Keep the note to 60 characters.",
  order: "To must be after From.",
};

// Field errors for a failed admin form: the field's fixed message, or for weekly
// hours ("hours.<weekday>") the specific message from dayRangesError.
export function formErrors(
  error: z.ZodError,
  messages: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const issue of error.issues) {
    const [field, weekday] = issue.path.map(String);
    if (field === "hours" && /^[1-7]$/.test(weekday ?? ""))
      errors[`hours.${weekday}`] = issue.message;
    else if (field && !errors[field])
      errors[field] = messages[field] ?? "Something went wrong. Please try again.";
  }
  return errors;
}

// The names of the fields that failed, e.g. ["name", "phone"].
export function invalidFields(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((issue) => String(issue.path[0] ?? "body")))];
}
