import { and, asc, count, eq, gt, gte, lt, ne } from "drizzle-orm";
import { isId } from "@/lib/admin-catalog";
import { getDb } from "@/lib/db";
import { appointments, staff, timeOff } from "@/lib/db/schema";
import { atTime } from "@/lib/time";

// The owner's Bookings and Time off tabs (spec 3.2, 9.3). Callers check the login first.

export type DayBooking = {
  id: string;
  staffId: string | null;
  staffName: string;
  serviceName: string;
  startAt: Date;
  endAt: Date;
  customerName: string;
  customerPhone: string;
  status: "booked" | "arrived" | "cancelled";
};

// Every booking starting on that date (business zone), cancelled ones included, by start time.
export async function listDay(
  date: string,
  zone: string,
  staffId: string | null,
): Promise<DayBooking[]> {
  const start = atTime(date, "00:00", zone);
  return getDb()
    .select({
      id: appointments.id,
      staffId: appointments.staffId,
      staffName: appointments.staffName,
      serviceName: appointments.serviceName,
      startAt: appointments.startAt,
      endAt: appointments.endAt,
      customerName: appointments.customerName,
      customerPhone: appointments.customerPhone,
      status: appointments.status,
    })
    .from(appointments)
    .where(
      and(
        gte(appointments.startAt, start.toJSDate()),
        lt(appointments.startAt, start.plus({ days: 1 }).toJSDate()),
        staffId && isId(staffId) ? eq(appointments.staffId, staffId) : undefined,
      ),
    )
    .orderBy(asc(appointments.startAt), asc(appointments.staffName));
}

// Check-in. Only a booking that is still "booked" changes.
export async function markArrived(id: string): Promise<boolean> {
  if (!isId(id)) return false;
  const rows = await getDb()
    .update(appointments)
    .set({ status: "arrived" })
    .where(and(eq(appointments.id, id), eq(appointments.status, "booked")))
    .returning({ id: appointments.id });
  return rows.length > 0;
}

// The owner may cancel any booking that is still "booked", past or future.
export async function cancelAsOwner(id: string, now: Date): Promise<boolean> {
  if (!isId(id)) return false;
  const rows = await getDb()
    .update(appointments)
    .set({ status: "cancelled", cancelledAt: now })
    .where(and(eq(appointments.id, id), eq(appointments.status, "booked")))
    .returning({ id: appointments.id });
  return rows.length > 0;
}

export type TimeOffRow = {
  id: string;
  staffId: string | null; // null = everyone
  staffName: string | null;
  startAt: Date;
  endAt: Date;
  note: string | null;
};

// Upcoming and current time off (not yet over), earliest first.
export async function listTimeOff(now: Date): Promise<TimeOffRow[]> {
  return getDb()
    .select({
      id: timeOff.id,
      staffId: timeOff.staffId,
      staffName: staff.name,
      startAt: timeOff.startAt,
      endAt: timeOff.endAt,
      note: timeOff.note,
    })
    .from(timeOff)
    .leftJoin(staff, eq(staff.id, timeOff.staffId))
    .where(gt(timeOff.endAt, now))
    .orderBy(asc(timeOff.startAt));
}

export async function addTimeOff(row: {
  staffId: string | null;
  startAt: Date;
  endAt: Date;
  note: string | null;
}) {
  await getDb().insert(timeOff).values(row);
}

export async function removeTimeOff(id: string) {
  if (!isId(id)) return;
  await getDb().delete(timeOff).where(eq(timeOff.id, id));
}

// Bookings (not cancelled) that overlap [from, to): for one person, or for everyone.
export async function bookingsDuring(
  staffId: string | null,
  from: Date,
  to: Date,
): Promise<number> {
  const [{ n }] = await getDb()
    .select({ n: count() })
    .from(appointments)
    .where(
      and(
        ne(appointments.status, "cancelled"),
        lt(appointments.startAt, to),
        gt(appointments.endAt, from),
        staffId ? eq(appointments.staffId, staffId) : undefined,
      ),
    );
  return n;
}
