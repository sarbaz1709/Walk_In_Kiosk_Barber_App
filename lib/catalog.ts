import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { services, staff, staffServices, type Settings } from "@/lib/db/schema";
import { durationLabel, phoneLabel, priceLabel } from "@/lib/format";

// GET /api/catalog (spec section 9.1): everything the first booking steps need.
export type Catalog = {
  business: {
    name: string;
    contactPhoneLabel: string | null;
    bookingOpen: boolean;
    maxDaysAhead: number;
  };
  services: {
    id: string;
    name: string;
    durationLabel: string;
    priceLabel: string | null;
    staffIds: string[]; // active staff who offer it, in the owner's order
  }[];
  staff: { id: string; name: string }[]; // active staff, in the owner's order
};

type Rows = {
  services: { id: string; name: string; durationMin: number; priceCents: number | null }[];
  staff: { id: string; name: string }[];
  links: { staffId: string; serviceId: string }[];
};

// Pure: only active staff, and only services at least one of them offers.
export function buildCatalog(settings: Settings, rows: Rows): Catalog {
  const order = rows.staff.map((person) => person.id);
  return {
    business: {
      name: settings.businessName,
      contactPhoneLabel: settings.contactPhone ? phoneLabel(settings.contactPhone) : null,
      bookingOpen: settings.bookingOpen,
      maxDaysAhead: settings.maxDaysAhead,
    },
    services: rows.services
      .map((service) => ({
        id: service.id,
        name: service.name,
        durationLabel: durationLabel(service.durationMin),
        priceLabel: priceLabel(service.priceCents),
        staffIds: order.filter((id) =>
          rows.links.some((link) => link.serviceId === service.id && link.staffId === id),
        ),
      }))
      .filter((service) => service.staffIds.length > 0),
    staff: rows.staff,
  };
}

export async function getCatalog(settings: Settings): Promise<Catalog> {
  const db = getDb();
  const [serviceRows, staffRows, links] = await Promise.all([
    db
      .select({
        id: services.id,
        name: services.name,
        durationMin: services.durationMin,
        priceCents: services.priceCents,
      })
      .from(services)
      .where(eq(services.active, true))
      .orderBy(asc(services.sortOrder), asc(services.createdAt)),
    db
      .select({ id: staff.id, name: staff.name })
      .from(staff)
      .where(eq(staff.active, true))
      .orderBy(asc(staff.sortOrder), asc(staff.createdAt)),
    db.select({ staffId: staffServices.staffId, serviceId: staffServices.serviceId }).from(staffServices),
  ]);
  return buildCatalog(settings, { services: serviceRows, staff: staffRows, links });
}
