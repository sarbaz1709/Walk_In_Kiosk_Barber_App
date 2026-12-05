import { and, asc, eq, gt, inArray, isNull, lt, ne, or } from "drizzle-orm";
import type { DateTime } from "luxon";
import { getDb } from "@/lib/db";
import {
  appointments,
  services,
  staff,
  staffServices,
  timeOff,
  weeklyHours,
} from "@/lib/db/schema";
import { findSlots, type Range, type Slot, type StaffDay } from "@/lib/slots/engine";
import { atTime, dateOf, dayLabels, fromDbTime, timeLabel, toIsoTime } from "@/lib/time";

// Turns the database's staff, hours, time off and bookings into StaffDays for the
// slot engine (spec section 8). The pure parts are exported and unit-tested; only
// loadAvailabilityData talks to the database.

export type HoursRow = { staffId: string; weekday: number; startTime: string; endTime: string };

// One weekday's working ranges on a date, in the business zone, earliest first.
export function windowsFor(
  date: string,
  hours: Omit<HoursRow, "staffId">[],
  zone: string,
): Range[] {
  const weekday = atTime(date, "00:00", zone).weekday; // 1 = Monday
  return hours
    .filter((h) => h.weekday === weekday)
    .map((h) => ({ start: atTime(date, h.startTime, zone), end: atTime(date, h.endTime, zone) }))
    .sort((a, b) => a.start.toMillis() - b.start.toMillis());
}

// Every "YYYY-MM-DD" from fromDate through toDate, by the calendar in the zone.
export function datesBetween(fromDate: string, toDate: string, zone: string): string[] {
  const dates: string[] = [];
  const last = atTime(toDate, "00:00", zone);
  for (let day = atTime(fromDate, "00:00", zone); day <= last; day = day.plus({ days: 1 })) {
    dates.push(dateOf(day));
  }
  return dates;
}

// The customers' booking window: today through today + maxDaysAhead - 1, in now's zone.
export function bookingWindow(now: DateTime, maxDaysAhead: number) {
  return {
    fromDate: dateOf(now),
    toDate: dateOf(now.startOf("day").plus({ days: maxDaysAhead - 1 })),
  };
}

export type AvailabilityData = {
  service: { id: string; name: string; durationMin: number; bufferMin: number; priceCents: number | null };
  staff: { id: string; name: string }[]; // active staff offering the service, owner's order
  hours: HoursRow[];
  timeOff: { staffId: string | null; startAt: Date; endAt: Date }[]; // staffId null = everyone
  appointments: { staffId: string | null; startAt: Date; blockEndAt: Date }[]; // not cancelled
};

export type AvailabilityDay = {
  date: string;
  slots: Slot[];
  bookingCounts: Record<string, number>; // staff id → bookings starting that day (for pickStaff)
};

type BuildOptions = {
  dates: string[];
  zone: string;
  now: DateTime;
  noticeMin: number;
  stepMin: number;
};

const overlaps = (start: DateTime, end: DateTime, day: Range) => start < day.end && day.start < end;

// Pure: one AvailabilityDay per date, with every staff member's StaffDay run through findSlots.
export function buildDays(data: AvailabilityData, o: BuildOptions): AvailabilityDay[] {
  return o.dates.map((date) => {
    const day = { start: atTime(date, "00:00", o.zone), end: atTime(date, "00:00", o.zone).plus({ days: 1 }) };
    const bookingCounts: Record<string, number> = {};

    const staffDays: StaffDay[] = data.staff.map((person) => {
      const busy: Range[] = [];
      bookingCounts[person.id] = 0;

      for (const a of data.appointments) {
        if (a.staffId !== person.id) continue;
        const start = fromDbTime(a.startAt, o.zone);
        const end = fromDbTime(a.blockEndAt, o.zone);
        if (overlaps(start, end, day)) busy.push({ start, end });
        if (start >= day.start && start < day.end) bookingCounts[person.id] += 1;
      }
      for (const t of data.timeOff) {
        if (t.staffId !== null && t.staffId !== person.id) continue;
        const start = fromDbTime(t.startAt, o.zone);
        const end = fromDbTime(t.endAt, o.zone);
        if (overlaps(start, end, day)) busy.push({ start, end });
      }

      const hours = data.hours.filter((h) => h.staffId === person.id);
      return { staffId: person.id, windows: windowsFor(date, hours, o.zone), busy };
    });

    const slots = findSlots({
      now: o.now,
      durationMin: data.service.durationMin,
      bufferMin: data.service.bufferMin,
      stepMin: o.stepMin,
      noticeMin: o.noticeMin,
      staff: staffDays,
    });
    return { date, slots, bookingCounts };
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LoadOptions = {
  serviceId: string;
  staffId: string | "any";
  fromDate: string;
  toDate: string;
  zone: string;
};

// Everything one service's availability needs over a date range, in two round trips:
// (service, candidate staff) then (their hours, time off, bookings). Null if the
// service doesn't exist or is hidden.
export async function loadAvailabilityData(o: LoadOptions): Promise<AvailabilityData | null> {
  if (!UUID.test(o.serviceId) || (o.staffId !== "any" && !UUID.test(o.staffId))) return null;
  const db = getDb();

  const [[service], candidates] = await Promise.all([
    db
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        bufferMin: services.bufferMin,
        priceCents: services.priceCents,
      })
      .from(services)
      .where(and(eq(services.id, o.serviceId), eq(services.active, true)))
      .limit(1),
    db
      .select({ id: staff.id, name: staff.name })
      .from(staff)
      .innerJoin(staffServices, eq(staffServices.staffId, staff.id))
      .where(
        and(
          eq(staffServices.serviceId, o.serviceId),
          eq(staff.active, true),
          o.staffId === "any" ? undefined : eq(staff.id, o.staffId),
        ),
      )
      .orderBy(asc(staff.sortOrder), asc(staff.createdAt)),
  ]);
  if (!service) return null;
  if (candidates.length === 0) {
    return { service, staff: [], hours: [], timeOff: [], appointments: [] };
  }

  const ids = candidates.map((person) => person.id);
  const rangeStart = atTime(o.fromDate, "00:00", o.zone).toJSDate();
  const rangeEnd = atTime(o.toDate, "00:00", o.zone).plus({ days: 1 }).toJSDate();

  const [hours, off, booked] = await Promise.all([
    db
      .select({
        staffId: weeklyHours.staffId,
        weekday: weeklyHours.weekday,
        startTime: weeklyHours.startTime,
        endTime: weeklyHours.endTime,
      })
      .from(weeklyHours)
      .where(inArray(weeklyHours.staffId, ids)),
    db
      .select({ staffId: timeOff.staffId, startAt: timeOff.startAt, endAt: timeOff.endAt })
      .from(timeOff)
      .where(
        and(
          or(inArray(timeOff.staffId, ids), isNull(timeOff.staffId)),
          lt(timeOff.startAt, rangeEnd),
          gt(timeOff.endAt, rangeStart),
        ),
      ),
    db
      .select({
        staffId: appointments.staffId,
        startAt: appointments.startAt,
        blockEndAt: appointments.blockEndAt,
      })
      .from(appointments)
      .where(
        and(
          inArray(appointments.staffId, ids),
          ne(appointments.status, "cancelled"),
          lt(appointments.startAt, rangeEnd),
          gt(appointments.blockEndAt, rangeStart),
        ),
      ),
  ]);

  return { service, staff: candidates, hours, timeOff: off, appointments: booked };
}

export type Availability = {
  service: AvailabilityData["service"];
  staff: AvailabilityData["staff"];
  days: AvailabilityDay[]; // every date in the range, including days with no slots
};

// Loads and builds availability for one service and one staff member (or "any").
// The zone and step come from settings; the caller passes them so settings are read once.
export async function getAvailability(o: {
  serviceId: string;
  staffId: string | "any";
  fromDate: string;
  toDate: string;
  noticeMin: number;
  now: DateTime;
  zone: string;
  stepMin: number;
}): Promise<Availability | null> {
  const data = await loadAvailabilityData(o);
  if (!data) return null;

  const days = buildDays(data, {
    dates: datesBetween(o.fromDate, o.toDate, o.zone),
    zone: o.zone,
    now: o.now,
    noticeMin: o.noticeMin,
    stepMin: o.stepMin,
  });
  return { service: data.service, staff: data.staff, days };
}

// What GET /api/availability (and a SLOT_TAKEN answer) sends the booking page:
// only days with open times, with their labels (spec section 9.1).
export type DayDTO = {
  date: string;
  label: string; // "Today", "Tomorrow", "Tue"
  dateLabel: string; // "Dec 8"
  longLabel: string; // "Tuesday, December 8"
  slots: { start: string; label: string }[]; // "2026-12-08T14:15:00-06:00", "2:15 PM"
};

export function toDayDTOs(days: AvailabilityDay[], zone: string, now: DateTime): DayDTO[] {
  return days
    .filter((day) => day.slots.length > 0)
    .map((day) => ({
      date: day.date,
      ...dayLabels(day.date, zone, now),
      slots: day.slots.map((slot) => ({ start: toIsoTime(slot.start), label: timeLabel(slot.start) })),
    }));
}
