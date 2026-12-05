import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// The data model from spec section 7. Moments in time are timestamptz (UTC);
// weekly hours are wall-clock "HH:mm" strings read in settings.timezone.
// The double-booking exclusion constraint on appointments is in a custom
// migration (drizzle/), since Drizzle can't express it.

const moment = (name: string) => timestamp(name, { withTimezone: true });

// Exactly one row (id = 1), created by a migration.
export const settings = pgTable(
  "settings",
  {
    id: integer("id").primaryKey().default(1),
    businessName: text("business_name").notNull().default("My Business"),
    timezone: text("timezone").notNull().default("America/Edmonton"),
    contactPhone: text("contact_phone"), // +1XXXXXXXXXX
    bookingOpen: boolean("booking_open").notNull().default(true),
    minNoticeMin: integer("min_notice_min").notNull().default(60),
    maxDaysAhead: integer("max_days_ahead").notNull().default(30),
    stepMin: integer("step_min").notNull().default(15),
  },
  (table) => [check("settings_single_row", sql`${table.id} = 1`)],
);

export const staff = pgTable("staff", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  durationMin: integer("duration_min").notNull(),
  priceCents: integer("price_cents"), // null = no price shown
  bufferMin: integer("buffer_min").notNull().default(0), // clean-up time after
  active: boolean("active").notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: moment("created_at").notNull().defaultNow(),
});

export const staffServices = pgTable(
  "staff_services",
  {
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    serviceId: uuid("service_id")
      .notNull()
      .references(() => services.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.staffId, table.serviceId] })],
);

// Several rows per day are allowed (split shifts). weekday: 1 = Monday, as in Luxon.
export const weeklyHours = pgTable(
  "weekly_hours",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    staffId: uuid("staff_id")
      .notNull()
      .references(() => staff.id, { onDelete: "cascade" }),
    weekday: integer("weekday").notNull(),
    startTime: text("start_time").notNull(), // "HH:mm"
    endTime: text("end_time").notNull(), // "HH:mm"
  },
  (table) => [
    check("weekly_hours_weekday", sql`${table.weekday} between 1 and 7`),
    check("weekly_hours_order", sql`${table.startTime} < ${table.endTime}`),
  ],
);

// staffId null = time off for everyone (holidays, closures).
export const timeOff = pgTable(
  "time_off",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    staffId: uuid("staff_id").references(() => staff.id, { onDelete: "cascade" }),
    startAt: moment("start_at").notNull(),
    endAt: moment("end_at").notNull(),
    note: text("note"),
  },
  (table) => [check("time_off_order", sql`${table.startAt} < ${table.endAt}`)],
);

export const appointments = pgTable(
  "appointments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    token: text("token").notNull().unique(), // the manage link, 32 random bytes base64url
    staffId: uuid("staff_id").references(() => staff.id, { onDelete: "set null" }),
    serviceId: uuid("service_id").references(() => services.id, { onDelete: "set null" }),
    // Copies taken at booking time, so edits and deletes never rewrite history.
    staffName: text("staff_name").notNull(),
    serviceName: text("service_name").notNull(),
    priceCents: integer("price_cents"),
    startAt: moment("start_at").notNull(),
    endAt: moment("end_at").notNull(), // start + duration
    blockEndAt: moment("block_end_at").notNull(), // end + clean-up time
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(), // +1XXXXXXXXXX
    status: text("status", { enum: ["booked", "arrived", "cancelled"] })
      .notNull()
      .default("booked"),
    source: text("source", { enum: ["online", "admin"] }).notNull(),
    createdAt: moment("created_at").notNull().defaultNow(),
    cancelledAt: moment("cancelled_at"),
  },
  (table) => [
    index("appointments_start_at_idx").on(table.startAt),
    index("appointments_customer_phone_idx").on(table.customerPhone),
    check("appointments_status", sql`${table.status} in ('booked', 'arrived', 'cancelled')`),
    check("appointments_source", sql`${table.source} in ('online', 'admin')`),
  ],
);

export type Settings = typeof settings.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
