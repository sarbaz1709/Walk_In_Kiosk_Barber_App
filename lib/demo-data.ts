import { count, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { services, settings, staff, staffServices, weeklyHours } from "@/lib/db/schema";

// The sample business from spec section 7, loaded from Settings on an empty install.
// The time zone is left as it is. No bookings, no time off.

const days = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export const DEMO = {
  businessName: "Northside Studio",
  contactPhone: "+14035550100",
  staff: [
    { key: "alex", name: "Alex", hours: days(1, 5).flatMap((d) => [[d, "09:00", "12:00"], [d, "13:00", "17:00"]] as const) },
    { key: "sam", name: "Sam", hours: days(2, 6).map((d) => [d, "10:00", "18:00"] as const) },
    { key: "jordan", name: "Jordan", hours: days(4, 7).map((d) => [d, "11:00", "19:00"] as const) },
  ],
  services: [
    { name: "Haircut", durationMin: 30, priceCents: 3500, bufferMin: 0, staff: ["alex", "sam", "jordan"] },
    { name: "Skin fade", durationMin: 45, priceCents: 4500, bufferMin: 0, staff: ["alex", "sam"] },
    { name: "Beard trim", durationMin: 15, priceCents: 2000, bufferMin: 0, staff: ["alex", "sam", "jordan"] },
    { name: "Colour", durationMin: 90, priceCents: 12000, bufferMin: 15, staff: ["sam"] },
    { name: "Kids cut", durationMin: 20, priceCents: 2500, bufferMin: 0, staff: ["alex", "jordan"] },
    { name: "Consultation", durationMin: 15, priceCents: null, bufferMin: 0, staff: ["jordan"] },
  ],
};

// True when there are no services and no staff: the only time demo data may be loaded.
export async function isEmptyInstall(): Promise<boolean> {
  const db = getDb();
  const [[s], [p]] = await Promise.all([
    db.select({ n: count() }).from(services),
    db.select({ n: count() }).from(staff),
  ]);
  return s.n === 0 && p.n === 0;
}

// Loads everything in one transaction. Returns false (and changes nothing) unless the
// install is empty. Locking the settings row makes two quick taps load it only once.
export async function loadDemoData(): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select id from settings where id = 1 for update`);
    const [[s], [p]] = await Promise.all([
      tx.select({ n: count() }).from(services),
      tx.select({ n: count() }).from(staff),
    ]);
    if (s.n > 0 || p.n > 0) return false;

    await tx
      .update(settings)
      .set({ businessName: DEMO.businessName, contactPhone: DEMO.contactPhone })
      .where(eq(settings.id, 1));

    const staffRows = await tx
      .insert(staff)
      .values(DEMO.staff.map((person, i) => ({ name: person.name, sortOrder: i + 1 })))
      .returning({ id: staff.id, name: staff.name });
    const staffId = (key: string) =>
      staffRows.find((row) => row.name === DEMO.staff.find((person) => person.key === key)?.name)!.id;

    await tx.insert(weeklyHours).values(
      DEMO.staff.flatMap((person) =>
        person.hours.map(([weekday, startTime, endTime]) => ({
          staffId: staffId(person.key),
          weekday,
          startTime,
          endTime,
        })),
      ),
    );

    const serviceRows = await tx
      .insert(services)
      .values(
        DEMO.services.map(({ name, durationMin, priceCents, bufferMin }, i) => ({
          name,
          durationMin,
          priceCents,
          bufferMin,
          sortOrder: i + 1,
        })),
      )
      .returning({ id: services.id, name: services.name });

    await tx.insert(staffServices).values(
      DEMO.services.flatMap((service) =>
        service.staff.map((key) => ({
          staffId: staffId(key),
          serviceId: serviceRows.find((row) => row.name === service.name)!.id,
        })),
      ),
    );
    return true;
  });
}
