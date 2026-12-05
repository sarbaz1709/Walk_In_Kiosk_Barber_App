import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { appointments } from "@/lib/db/schema";

// The customer's manage link, /b/<token> (spec 3.1 and 9.2). The token is 32 random
// bytes as base64url: 43 characters. Anything else can't be a booking.
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type ManagedBooking = {
  id: string;
  serviceName: string;
  staffName: string;
  startAt: Date;
  endAt: Date;
  customerName: string;
  status: "booked" | "arrived" | "cancelled";
};

export async function findBooking(token: string): Promise<ManagedBooking | null> {
  if (!TOKEN.test(token)) return null;
  const [row] = await getDb()
    .select({
      id: appointments.id,
      serviceName: appointments.serviceName,
      staffName: appointments.staffName,
      startAt: appointments.startAt,
      endAt: appointments.endAt,
      customerName: appointments.customerName,
      status: appointments.status,
    })
    .from(appointments)
    .where(eq(appointments.token, token))
    .limit(1);
  return row ?? null;
}

// What the manage page shows. "active" is the only state with a Cancel button.
export type ManageView = "not-found" | "cancelled" | "passed" | "arrived" | "active";

export function manageView(booking: ManagedBooking | null, now: Date): ManageView {
  if (!booking) return "not-found";
  if (booking.status === "cancelled") return "cancelled";
  if (booking.startAt <= now) return "passed";
  return booking.status === "arrived" ? "arrived" : "active";
}

export type CancelResult = "cancelled" | Exclude<ManageView, "active">;

// Cancels only a booking that is still "booked" and hasn't started, in one statement,
// so two taps (or a booking that started a second ago) can't slip through.
export async function cancelByToken(token: string, now: Date): Promise<CancelResult> {
  if (!TOKEN.test(token)) return "not-found";
  const [cancelled] = await getDb()
    .update(appointments)
    .set({ status: "cancelled", cancelledAt: now })
    .where(
      and(
        eq(appointments.token, token),
        eq(appointments.status, "booked"),
        gt(appointments.startAt, now),
      ),
    )
    .returning({ id: appointments.id });
  if (cancelled) return "cancelled";

  // Nothing changed: say why.
  const view = manageView(await findBooking(token), now);
  return view === "active" ? "passed" : view;
}
