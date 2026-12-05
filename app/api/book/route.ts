import { apiError, clientIp, json, serverError } from "@/lib/api";
import { createBooking } from "@/lib/booking";
import { allow } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { bookingSchema, invalidFields } from "@/lib/validation";

const RATE_LIMIT = 5; // attempts per IP…
const RATE_WINDOW_MS = 10 * 60 * 1000; // …per 10 minutes (spec 9.1 step 1)

// POST /api/book: create a booking (spec 9.1). Never logs names, phones or the body.
export async function POST(request: Request) {
  if (!allow(`book:${clientIp(request)}`, RATE_LIMIT, RATE_WINDOW_MS)) {
    return apiError(429, "RATE_LIMITED", "Too many booking attempts");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_INPUT", "Body is not JSON", { fields: ["body"] });
  }
  const input = bookingSchema.safeParse(body);
  if (!input.success) {
    return apiError(400, "INVALID_INPUT", "Invalid booking", { fields: invalidFields(input.error) });
  }

  try {
    const settings = await getSettings();
    const result = await createBooking(
      input.data,
      {
        source: "online",
        noticeMin: settings.minNoticeMin,
        maxDaysAhead: settings.maxDaysAhead,
        limits: true,
      },
      settings,
    );

    if (result.ok) return json(result.booking, 201);
    switch (result.error) {
      case "INVALID_INPUT":
        return apiError(400, "INVALID_INPUT", "Invalid booking", { fields: result.fields });
      case "BOOKING_CLOSED":
        return apiError(423, "BOOKING_CLOSED", "Online booking is paused");
      case "PHONE_LIMIT":
        return apiError(409, "PHONE_LIMIT", "Too many upcoming bookings for this phone");
      case "SLOT_TAKEN":
        return apiError(409, "SLOT_TAKEN", "That time is no longer free", { days: result.days });
    }
  } catch (error) {
    return serverError("POST /api/book", error);
  }
}
