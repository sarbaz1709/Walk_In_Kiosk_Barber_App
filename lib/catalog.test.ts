import { describe, expect, it } from "vitest";
import { buildCatalog } from "@/lib/catalog";
import type { Settings } from "@/lib/db/schema";

const settings: Settings = {
  id: 1,
  businessName: "Northside Studio",
  timezone: "America/Edmonton",
  contactPhone: "+14035550100",
  bookingOpen: true,
  minNoticeMin: 60,
  maxDaysAhead: 30,
  stepMin: 15,
};

const rows = {
  services: [
    { id: "haircut", name: "Haircut", durationMin: 30, priceCents: 3500 },
    { id: "consult", name: "Consultation", durationMin: 15, priceCents: null },
    { id: "colour", name: "Colour", durationMin: 90, priceCents: 12000 },
  ],
  staff: [
    { id: "sam", name: "Sam" },
    { id: "alex", name: "Alex" },
  ],
  links: [
    { staffId: "alex", serviceId: "haircut" },
    { staffId: "sam", serviceId: "haircut" },
    { staffId: "alex", serviceId: "consult" },
    { staffId: "jordan", serviceId: "colour" }, // Jordan is inactive (not in staff)
  ],
};

describe("buildCatalog", () => {
  const catalog = buildCatalog(settings, rows);

  it("formats the business details", () => {
    expect(catalog.business).toEqual({
      name: "Northside Studio",
      contactPhoneLabel: "(403) 555-0100",
      bookingOpen: true,
      maxDaysAhead: 30,
    });
    expect(buildCatalog({ ...settings, contactPhone: null }, rows).business.contactPhoneLabel).toBeNull();
  });

  it("lists services with labels and active staff in the owner's order", () => {
    expect(catalog.services).toEqual([
      { id: "haircut", name: "Haircut", durationLabel: "30 min", priceLabel: "$35", staffIds: ["sam", "alex"] },
      { id: "consult", name: "Consultation", durationLabel: "15 min", priceLabel: null, staffIds: ["alex"] },
    ]);
  });

  it("drops services that only inactive staff offer", () => {
    expect(catalog.services.map((s) => s.id)).not.toContain("colour");
    expect(catalog.staff).toEqual(rows.staff);
  });
});
