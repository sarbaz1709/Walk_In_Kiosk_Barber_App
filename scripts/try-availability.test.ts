// TEMPORARY (Part 2.2): prints real availability from the database in .env.local.
// Run with: npm run try:availability   ·   Delete this file and that npm script when done.
// Skipped by a normal `npm test`, which doesn't load .env.local.
import { asc, eq } from "drizzle-orm";
import { describe, it } from "vitest";
import { bookingWindow, getAvailability } from "@/lib/availability";
import { getDb } from "@/lib/db";
import { services, staff } from "@/lib/db/schema";
import { getSettings } from "@/lib/settings";
import { nowIn, timeLabel } from "@/lib/time";

const SHOW_DAYS = 7;

describe.runIf(process.env.DATABASE_URL)("availability against the real database", () => {
  it("prints the next days for every active service", { timeout: 30_000 }, async () => {
    const settings = await getSettings();
    const zone = settings.timezone;
    const now = nowIn(zone);
    const { fromDate } = bookingWindow(now, settings.maxDaysAhead);
    const { toDate } = bookingWindow(now, Math.min(SHOW_DAYS, settings.maxDaysAhead));
    const lines = [
      `Now: ${now.toFormat("ccc LLL d, h:mm a")} (${zone}) · step ${settings.stepMin} min · notice ${settings.minNoticeMin} min`,
    ];

    const db = getDb();
    const activeServices = await db
      .select({ id: services.id })
      .from(services)
      .where(eq(services.active, true))
      .orderBy(asc(services.sortOrder));
    const names = new Map((await db.select({ id: staff.id, name: staff.name }).from(staff)).map((s) => [s.id, s.name]));

    if (activeServices.length === 0) lines.push("No active services yet: add rows first (see the chat for SQL).");

    for (const { id } of activeServices) {
      const result = await getAvailability({
        serviceId: id,
        staffId: "any",
        fromDate,
        toDate,
        noticeMin: settings.minNoticeMin,
        now,
        zone,
        stepMin: settings.stepMin,
      });
      if (!result) continue;
      const { service } = result;
      lines.push(
        "",
        `${service.name} (${service.durationMin} min, clean-up ${service.bufferMin}) · Anyone of: ${result.staff.map((s) => s.name).join(", ") || "nobody"}`,
      );
      for (const day of result.days) {
        const booked = Object.entries(day.bookingCounts)
          .filter(([, n]) => n > 0)
          .map(([staffId, n]) => `${names.get(staffId)} ${n}`)
          .join(", ");
        const times = day.slots
          .map((s) => `${timeLabel(s.start).replace(":00 ", " ")}[${s.staffIds.map((sid) => names.get(sid)?.[0]).join("")}]`)
          .join(" ");
        lines.push(
          `  ${day.date}: ${day.slots.length} times${booked ? ` · booked: ${booked}` : ""}`,
          ...(times ? [`    ${times}`] : []),
        );
      }
    }
    console.log(lines.join("\n"));
  });
});
