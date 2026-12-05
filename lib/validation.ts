import { z } from "zod";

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

// The names of the fields that failed, e.g. ["name", "phone"].
export function invalidFields(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((issue) => String(issue.path[0] ?? "body")))];
}
