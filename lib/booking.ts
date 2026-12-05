import { randomBytes } from "node:crypto";
import { and, count, eq, gt } from "drizzle-orm";
import type { DateTime } from "luxon";
import { bookingWindow, getAvailability, toDayDTOs, type DayDTO } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { appointments, type Settings } from "@/lib/db/schema";
import { firstName } from "@/lib/format";
import { pickStaff } from "@/lib/slots/engine";
import { dateOf, fromDbTime, longDateLabel, nowIn, parseIn, timeLabel } from "@/lib/time";
import type { BookingRequest } from "@/lib/validation";

// Creating a booking (spec section 9.1, steps 2–8). Shared by POST /api/book and,
// from Part 4, the admin's new-booking form. The database's exclusion constraint is
// the real guard against double booking; the checks here give friendly answers.

export const PHONE_LIMIT = 3; // upcoming bookings per phone number (public only)

export type BookingRules = {
  source: "online" | "admin";
  noticeMin: number; // the owner books with 0
  maxDaysAhead: number; // the owner books up to 365
  limits: boolean; // public only: "booking open" switch and the phone limit
};

export type BookingSummary = {
  token: string;
  firstName: string;
  serviceName: string;
  staffName: string;
  longDateLabel: string; // "Tuesday, December 8"
  timeLabel: string; // "2:15 PM"
};

export type BookingResult =
  | { ok: true; booking: BookingSummary }
  | { ok: false; error: "INVALID_INPUT"; fields: string[] }
  | { ok: false; error: "BOOKING_CLOSED" }
  | { ok: false; error: "PHONE_LIMIT" }
  | { ok: false; error: "SLOT_TAKEN"; days: DayDTO[] };

// Postgres exclusion_violation (23P01), whether it's on the error or, as Drizzle
// wraps it, on error.cause.
export function isOverlapError(error: unknown): boolean {
  const codeOf = (value: unknown) =>
    typeof value === "object" && value !== null && "code" in value ? value.code : undefined;
  const cause = typeof error === "object" && error !== null && "cause" in error ? error.cause : undefined;
  return codeOf(error) === "23P01" || codeOf(cause) === "23P01";
}

type BookedRow = {
  token: string;
  customerName: string;
  serviceName: string;
  staffName: string;
  startAt: Date;
};

function summaryOf(row: BookedRow, zone: string): BookingSummary {
  const start = fromDbTime(row.startAt, zone);
  return {
    token: row.token,
    firstName: firstName(row.customerName),
    serviceName: row.serviceName,
    staffName: row.staffName,
    longDateLabel: longDateLabel(start),
    timeLabel: timeLabel(start),
  };
}

// Step 4: the same phone, service and start already booked (a double tap) counts as success.
async function findDuplicate(input: BookingRequest, start: DateTime) {
  const [row] = await getDb()
    .select({
      token: appointments.token,
      customerName: appointments.customerName,
      serviceName: appointments.serviceName,
      staffName: appointments.staffName,
      startAt: appointments.startAt,
    })
    .from(appointments)
    .where(
      and(
        eq(appointments.customerPhone, input.phone),
        eq(appointments.serviceId, input.service),
        eq(appointments.startAt, start.toJSDate()),
        eq(appointments.status, "booked"),
      ),
    )
    .limit(1);
  return row;
}

export async function createBooking(
  input: BookingRequest,
  rules: BookingRules,
  settings: Settings,
  now: DateTime = nowIn(settings.timezone),
): Promise<BookingResult> {
  const zone = settings.timezone;
  const db = getDb();
  const start = parseIn(input.start, zone);

  // Fresh open times for the Time step after a clash (the owner's form doesn't need them).
  const slotTaken = async (): Promise<BookingResult> => {
    if (rules.source !== "online") return { ok: false, error: "SLOT_TAKEN", days: [] };
    const window = bookingWindow(now, rules.maxDaysAhead);
    const fresh = await getAvailability({
      serviceId: input.service,
      staffId: input.staff,
      ...window,
      noticeMin: rules.noticeMin,
      now,
      zone,
      stepMin: settings.stepMin,
    });
    return { ok: false, error: "SLOT_TAKEN", days: fresh ? toDayDTOs(fresh.days, zone, now) : [] };
  };

  // Step 3: the owner's "take online bookings" switch.
  if (rules.limits && !settings.bookingOpen) return { ok: false, error: "BOOKING_CLOSED" };

  // Step 4: duplicate.
  const duplicate = await findDuplicate(input, start);
  if (duplicate) return { ok: true, booking: summaryOf(duplicate, zone) };

  // Step 5: at most PHONE_LIMIT upcoming bookings per phone.
  if (rules.limits) {
    const [{ upcoming }] = await db
      .select({ upcoming: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.customerPhone, input.phone),
          eq(appointments.status, "booked"),
          gt(appointments.startAt, now.toJSDate()),
        ),
      );
    if (upcoming >= PHONE_LIMIT) return { ok: false, error: "PHONE_LIMIT" };
  }

  // Step 6: the start must be one of that day's open times, inside the booking window.
  const date = dateOf(start);
  const window = bookingWindow(now, rules.maxDaysAhead);
  if (date < window.fromDate || date > window.toDate) return slotTaken();

  const availability = await getAvailability({
    serviceId: input.service,
    staffId: input.staff,
    fromDate: date,
    toDate: date,
    noticeMin: rules.noticeMin,
    now,
    zone,
    stepMin: settings.stepMin,
  });
  if (!availability) return { ok: false, error: "INVALID_INPUT", fields: ["service"] };
  if (availability.staff.length === 0) {
    return { ok: false, error: "INVALID_INPUT", fields: [input.staff === "any" ? "service" : "staff"] };
  }

  const [day] = availability.days;
  const slot = day.slots.find((candidate) => candidate.start.toMillis() === start.toMillis());
  if (!slot) return slotTaken();

  // Step 7: pick the staff member and insert. If the database rejects an overlap
  // (someone booked a moment ago), "Anyone" tries the next free person once.
  const { service } = availability;
  const order = availability.staff.map((person) => person.id);
  let candidates = [...slot.staffIds];

  for (let attempt = 0; attempt < 2 && candidates.length > 0; attempt++) {
    const staffId = pickStaff(candidates, day.bookingCounts, order);
    const staffName = availability.staff.find((person) => person.id === staffId)?.name ?? "";
    const end = start.plus({ minutes: service.durationMin });
    const row = {
      token: randomBytes(32).toString("base64url"),
      customerName: input.name,
      serviceName: service.name,
      staffName,
      startAt: start.toJSDate(),
    };

    try {
      await db.insert(appointments).values({
        ...row,
        staffId,
        serviceId: service.id,
        priceCents: service.priceCents,
        endAt: end.toJSDate(),
        blockEndAt: end.plus({ minutes: service.bufferMin }).toJSDate(),
        customerPhone: input.phone,
        source: rules.source,
      });
      return { ok: true, booking: summaryOf(row, zone) }; // Step 8
    } catch (error) {
      if (!isOverlapError(error)) throw error;
      // A double tap that raced itself: the other request already booked it.
      const raced = await findDuplicate(input, start);
      if (raced) return { ok: true, booking: summaryOf(raced, zone) };
      candidates = candidates.filter((id) => id !== staffId);
    }
  }
  return slotTaken();
}
