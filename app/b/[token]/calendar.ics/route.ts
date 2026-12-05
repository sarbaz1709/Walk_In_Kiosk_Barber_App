import { connection, type NextRequest } from "next/server";
import { serverError } from "@/lib/api";
import { bookingIcs, icsFilename } from "@/lib/ics";
import { findBooking } from "@/lib/manage";
import { getSettings } from "@/lib/settings";
import { dateOf, fromDbTime } from "@/lib/time";

const PRIVATE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

// GET /b/<token>/calendar.ics: the booking as a calendar file (spec 9.2).
export async function GET(request: NextRequest, ctx: RouteContext<"/b/[token]/calendar.ics">) {
  await connection();
  const { token } = await ctx.params;

  try {
    const [settings, booking] = await Promise.all([getSettings(), findBooking(token)]);
    if (!booking || booking.status === "cancelled") {
      return new Response("We couldn't find this booking.", { status: 404, headers: PRIVATE });
    }

    const manageUrl = `${request.nextUrl.origin}/b/${token}`;
    const date = dateOf(fromDbTime(booking.startAt, settings.timezone));
    const body = bookingIcs({
      uid: `${booking.id}@booking-app`,
      title: `${booking.serviceName} with ${booking.staffName}`,
      location: settings.businessName,
      start: booking.startAt,
      end: booking.endAt,
      manageUrl,
      stamp: new Date(),
    });

    return new Response(body, {
      headers: {
        ...PRIVATE,
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="${icsFilename(booking.serviceName, date)}"`,
      },
    });
  } catch (error) {
    return serverError("GET /b/[token]/calendar.ics", error);
  }
}
