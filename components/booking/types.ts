// What the booking page receives from the API (spec section 9.1). Type-only imports,
// so no server code reaches the browser.
import type { DayDTO } from "@/lib/availability";
import type { BookingSummary } from "@/lib/booking";
import type { Catalog } from "@/lib/catalog";

export type { BookingSummary, Catalog, DayDTO };
export type ServiceDTO = Catalog["services"][number];
export type StaffDTO = Catalog["staff"][number];
export type SlotDTO = DayDTO["slots"][number];
export type StaffChoice = string | "any";

// The parts of Screen every booking step shares: the business name at the top and the
// contact line at the bottom (spec 3.1). Both are missing until the catalog loads.
export type Shell = { businessName?: string; contactLine?: string };
