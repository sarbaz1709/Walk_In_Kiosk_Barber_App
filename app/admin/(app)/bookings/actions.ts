"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { cancelAsOwner, markArrived as markArrivedRow } from "@/lib/admin-bookings";
import { isId } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { getAvailability } from "@/lib/availability";
import { createBooking } from "@/lib/booking";
import { getSettings } from "@/lib/settings";
import { addDays, dateOf, nowIn, parseIn, timeLabel, toIsoTime, validDate } from "@/lib/time";
import { bookingSchema, invalidFields } from "@/lib/validation";

const OWNER_DAYS_AHEAD = 365; // the owner can book up to a year ahead (spec 3.2)

// Spec 3.2 "Bookings": check-in and cancel.
export async function markArrived(id: string) {
  await requireAdmin();
  await markArrivedRow(id);
  revalidatePath("/admin");
}

export async function cancelAppointment(id: string) {
  await requireAdmin();
  await cancelAsOwner(id, new Date());
  revalidatePath("/admin");
}

// The New booking form's time options: the same engine as the booking page, with no
// minimum notice (spec 3.2, 9.3).
export async function adminAvailability(
  serviceId: string,
  staffId: string,
  date: string,
): Promise<{ slots: { start: string; label: string }[] } | { error: string }> {
  await requireAdmin();
  const settings = await getSettings();
  const zone = settings.timezone;
  const now = nowIn(zone);
  const today = dateOf(now);
  const day = validDate(date, zone);
  if (!isId(serviceId) || (staffId !== "any" && !isId(staffId)))
    return { error: "Pick a service and who." };
  if (!day || day < today || day > addDays(today, OWNER_DAYS_AHEAD - 1, zone)) {
    return { error: "Pick a day from today to a year ahead." };
  }

  const result = await getAvailability({
    serviceId,
    staffId,
    fromDate: day,
    toDate: day,
    noticeMin: 0,
    now,
    zone,
    stepMin: settings.stepMin,
  });
  const slots = result?.days[0]?.slots ?? [];
  return {
    slots: slots.map((slot) => ({ start: toIsoTime(slot.start), label: timeLabel(slot.start) })),
  };
}

export type NewBookingResult = { errors?: Record<string, string>; error?: string };

const FIELD_ERRORS: Record<string, string> = {
  service: "Pick a service.",
  staff: "Pick who.",
  start: "Pick a time.",
  name: "Enter a name using letters, spaces, hyphens, apostrophes or periods.",
  phone: "Enter 10 digits.",
};

// A phone-in booking (spec 3.2): through lib/booking.ts with notice 0, up to a year
// ahead, and no rate or phone limit. Goes back to Bookings on that date.
export async function adminCreateBooking(input: unknown): Promise<NewBookingResult> {
  await requireAdmin();
  const parsed = bookingSchema.safeParse(input);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const field of invalidFields(parsed.error))
      errors[field] = FIELD_ERRORS[field] ?? "Something went wrong. Please try again.";
    return { errors };
  }

  const settings = await getSettings();
  const result = await createBooking(
    parsed.data,
    { source: "admin", noticeMin: 0, maxDaysAhead: OWNER_DAYS_AHEAD, limits: false },
    settings,
  );
  if (result.ok) {
    revalidatePath("/admin");
    redirect(`/admin?date=${dateOf(parseIn(parsed.data.start, settings.timezone))}`);
  }
  if (result.error === "INVALID_INPUT") {
    return {
      errors: Object.fromEntries(
        result.fields.map((field) => [field, FIELD_ERRORS[field] ?? "Something went wrong."]),
      ),
    };
  }
  return { error: "That time was just taken. Please pick another." };
}
