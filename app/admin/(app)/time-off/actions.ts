"use server";

import { revalidatePath } from "next/cache";
import {
  addTimeOff as addTimeOffRow,
  bookingsDuring,
  removeTimeOff as removeTimeOffRow,
} from "@/lib/admin-bookings";
import { requireAdmin } from "@/lib/admin-auth";
import { getSettings } from "@/lib/settings";
import { atTime } from "@/lib/time";
import { formErrors, TIME_OFF_ERRORS, timeOffSchema } from "@/lib/validation";

export type TimeOffResult = { ok?: true; errors?: Record<string, string> };

// The form's values as moments in the business zone, or errors.
async function parse(input: unknown) {
  const parsed = timeOffSchema.safeParse(input);
  if (!parsed.success) return { errors: formErrors(parsed.error, TIME_OFF_ERRORS) };
  const { timezone } = await getSettings();
  const { staffId, fromDate, fromTime, toDate, toTime, note } = parsed.data;
  const from = atTime(fromDate, fromTime, timezone);
  const to = atTime(toDate, toTime, timezone);
  if (!from.isValid || !to.isValid) return { errors: { fromDate: TIME_OFF_ERRORS.fromDate } };
  if (to <= from) return { errors: { toDate: TIME_OFF_ERRORS.order } };
  return {
    row: {
      staffId: staffId === "everyone" ? null : staffId,
      startAt: from.toJSDate(),
      endAt: to.toJSDate(),
      note: note || null,
    },
  };
}

// Spec 3.2 "Time off". Existing bookings inside it are not cancelled.
export async function addTimeOff(input: unknown): Promise<TimeOffResult> {
  await requireAdmin();
  const result = await parse(input);
  if (result.errors) return { errors: result.errors };
  await addTimeOffRow(result.row);
  revalidatePath("/admin/time-off");
  return { ok: true };
}

export async function removeTimeOff(id: string) {
  await requireAdmin();
  await removeTimeOffRow(id);
  revalidatePath("/admin/time-off");
}

// For the form's note "Alex has 2 bookings during this time.": null while the form isn't complete.
export async function timeOffConflicts(input: unknown): Promise<number | null> {
  await requireAdmin();
  const result = await parse(input);
  if (result.errors) return null;
  return bookingsDuring(result.row.staffId, result.row.startAt, result.row.endAt);
}
