import { connection, type NextRequest } from "next/server";
import { apiError, json, serverError } from "@/lib/api";
import { bookingWindow, getAvailability, toDayDTOs } from "@/lib/availability";
import { getSettings } from "@/lib/settings";
import { nowIn } from "@/lib/time";
import { availabilityQuery, invalidFields } from "@/lib/validation";

// GET /api/availability?service=<id>&staff=<id or any>: open times for the whole
// booking window, only days that have some (spec 9.1).
export async function GET(request: NextRequest) {
  await connection();

  const params = request.nextUrl.searchParams;
  const query = availabilityQuery.safeParse({
    service: params.get("service") ?? undefined,
    staff: params.get("staff") ?? undefined,
  });
  if (!query.success) {
    return apiError(400, "INVALID_INPUT", "Invalid query", { fields: invalidFields(query.error) });
  }

  try {
    const settings = await getSettings();
    if (!settings.bookingOpen) return apiError(423, "BOOKING_CLOSED", "Online booking is paused");

    const zone = settings.timezone;
    const now = nowIn(zone);
    const result = await getAvailability({
      serviceId: query.data.service,
      staffId: query.data.staff,
      ...bookingWindow(now, settings.maxDaysAhead),
      noticeMin: settings.minNoticeMin,
      now,
      zone,
      stepMin: settings.stepMin,
    });
    if (!result) return apiError(400, "INVALID_INPUT", "Unknown service", { fields: ["service"] });
    if (result.staff.length === 0) {
      const field = query.data.staff === "any" ? "service" : "staff";
      return apiError(400, "INVALID_INPUT", "Nobody offers this", { fields: [field] });
    }
    return json({ days: toDayDTOs(result.days, zone, now) });
  } catch (error) {
    return serverError("GET /api/availability", error);
  }
}
