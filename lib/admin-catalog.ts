import { and, asc, count, eq, gt, inArray, max, ne, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { appointments, services, staff, staffServices, weeklyHours } from "@/lib/db/schema";
import { moveInOrder } from "@/lib/reorder";

// The owner's Services and Staff tabs (spec 3.2, 9.3). Callers check the login first.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isId = (value: string) => UUID.test(value);

type Db = ReturnType<typeof getDb>;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

// ---- Services ----

export type ServiceRow = {
  id: string;
  name: string;
  durationMin: number;
  priceCents: number | null;
  bufferMin: number;
  active: boolean;
  staffIds: string[];
};

export async function listServices(): Promise<ServiceRow[]> {
  const db = getDb();
  const [rows, links] = await Promise.all([
    db
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
        bufferMin: services.bufferMin,
        active: services.active,
      })
      .from(services)
      .orderBy(asc(services.sortOrder), asc(services.createdAt)),
    db.select().from(staffServices),
  ]);
  return rows.map((row) => ({
    ...row,
    staffIds: links.filter((link) => link.serviceId === row.id).map((link) => link.staffId),
  }));
}

export async function getService(id: string): Promise<ServiceRow | null> {
  if (!isId(id)) return null;
  return (await listServices()).find((row) => row.id === id) ?? null;
}

export type ServiceData = {
  name: string;
  durationMin: number;
  priceCents: number | null;
  bufferMin: number;
  active: boolean;
  staffIds: string[];
};

// Creates (id null) or updates a service and who does it, in one transaction.
// Returns false if the service to update doesn't exist.
export async function saveService(id: string | null, data: ServiceData): Promise<boolean> {
  const { staffIds, ...fields } = data;
  return getDb().transaction(async (tx) => {
    let serviceId = id;
    if (serviceId === null) {
      const [{ last }] = await tx.select({ last: max(services.sortOrder) }).from(services);
      [{ id: serviceId }] = await tx
        .insert(services)
        .values({ ...fields, sortOrder: (last ?? 0) + 1 })
        .returning({ id: services.id });
    } else {
      const updated = await tx
        .update(services)
        .set(fields)
        .where(eq(services.id, serviceId))
        .returning({ id: services.id });
      if (updated.length === 0) return false;
      await tx.delete(staffServices).where(eq(staffServices.serviceId, serviceId));
    }
    const known = await existingIds(tx, "staff", staffIds);
    if (known.length > 0) {
      await tx
        .insert(staffServices)
        .values(known.map((staffId) => ({ staffId, serviceId: serviceId! })));
    }
    return true;
  });
}

// Always allowed: bookings keep their copy of the name and price (spec 3.2).
export async function deleteService(id: string) {
  if (!isId(id)) return;
  await getDb().delete(services).where(eq(services.id, id));
}

// ---- Staff ----

export type HoursRange = { weekday: number; startTime: string; endTime: string };

export type StaffRow = {
  id: string;
  name: string;
  active: boolean;
  serviceIds: string[];
  hours: HoursRange[];
};

export async function listStaff(): Promise<StaffRow[]> {
  const db = getDb();
  const [rows, links, hours] = await Promise.all([
    db
      .select({ id: staff.id, name: staff.name, active: staff.active })
      .from(staff)
      .orderBy(asc(staff.sortOrder), asc(staff.createdAt)),
    db.select().from(staffServices),
    db
      .select({
        staffId: weeklyHours.staffId,
        weekday: weeklyHours.weekday,
        startTime: weeklyHours.startTime,
        endTime: weeklyHours.endTime,
      })
      .from(weeklyHours)
      .orderBy(asc(weeklyHours.weekday), asc(weeklyHours.startTime)),
  ]);
  return rows.map((row) => ({
    ...row,
    serviceIds: links.filter((link) => link.staffId === row.id).map((link) => link.serviceId),
    hours: hours
      .filter((h) => h.staffId === row.id)
      .map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime })),
  }));
}

export async function getStaff(id: string): Promise<StaffRow | null> {
  if (!isId(id)) return null;
  return (await listStaff()).find((row) => row.id === id) ?? null;
}

export type StaffData = {
  name: string;
  active: boolean;
  serviceIds: string[];
  hours: HoursRange[];
};

// Name, "takes bookings", services and weekly hours together, in one transaction (spec 9.3).
export async function saveStaff(id: string | null, data: StaffData): Promise<boolean> {
  const { serviceIds, hours, ...fields } = data;
  return getDb().transaction(async (tx) => {
    let staffId = id;
    if (staffId === null) {
      const [{ last }] = await tx.select({ last: max(staff.sortOrder) }).from(staff);
      [{ id: staffId }] = await tx
        .insert(staff)
        .values({ ...fields, sortOrder: (last ?? 0) + 1 })
        .returning({ id: staff.id });
    } else {
      const updated = await tx
        .update(staff)
        .set(fields)
        .where(eq(staff.id, staffId))
        .returning({ id: staff.id });
      if (updated.length === 0) return false;
      await tx.delete(staffServices).where(eq(staffServices.staffId, staffId));
      await tx.delete(weeklyHours).where(eq(weeklyHours.staffId, staffId));
    }
    const known = await existingIds(tx, "services", serviceIds);
    if (known.length > 0) {
      await tx
        .insert(staffServices)
        .values(known.map((serviceId) => ({ staffId: staffId!, serviceId })));
    }
    if (hours.length > 0) {
      await tx.insert(weeklyHours).values(hours.map((h) => ({ ...h, staffId: staffId! })));
    }
    return true;
  });
}

// Blocked while they have upcoming (not cancelled) bookings (spec 3.2). Locking the row
// first means a booking being made at the same moment either shows up here or waits.
export async function deleteStaff(
  id: string,
  now: Date,
): Promise<"deleted" | "has-bookings" | "not-found"> {
  if (!isId(id)) return "not-found";
  return getDb().transaction(async (tx) => {
    const locked = await tx.execute(sql`select id from staff where id = ${id} for update`);
    if (locked.rows.length === 0) return "not-found";
    const [{ upcoming }] = await tx
      .select({ upcoming: count() })
      .from(appointments)
      .where(
        and(
          eq(appointments.staffId, id),
          ne(appointments.status, "cancelled"),
          gt(appointments.startAt, now),
        ),
      );
    if (upcoming > 0) return "has-bookings";
    await tx.delete(staff).where(eq(staff.id, id));
    return "deleted";
  });
}

// ---- Shared ----

// ↑ ↓: renumbers the whole list 1, 2, 3… in its new order.
export async function move(table: "services" | "staff", id: string, direction: "up" | "down") {
  if (!isId(id)) return;
  const target = table === "services" ? services : staff;
  await getDb().transaction(async (tx) => {
    const rows = await tx
      .select({ id: target.id, sortOrder: target.sortOrder })
      .from(target)
      .orderBy(asc(target.sortOrder), asc(target.createdAt));
    const order = moveInOrder(
      rows.map((row) => row.id),
      id,
      direction,
    );
    for (const [index, rowId] of order.entries()) {
      if (rows.find((row) => row.id === rowId)?.sortOrder !== index + 1) {
        await tx
          .update(target)
          .set({ sortOrder: index + 1 })
          .where(eq(target.id, rowId));
      }
    }
  });
}

// Drops ids that don't exist (e.g. deleted in another tab).
async function existingIds(tx: Tx, table: "services" | "staff", ids: string[]): Promise<string[]> {
  const valid = [...new Set(ids)].filter(isId);
  if (valid.length === 0) return [];
  const target = table === "services" ? services : staff;
  const rows = await tx.select({ id: target.id }).from(target).where(inArray(target.id, valid));
  return rows.map((row) => row.id);
}
