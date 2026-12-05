-- Custom SQL migration (spec section 7): Drizzle can't express these.

-- The double-booking guarantee: no two non-cancelled appointments for the same
-- staff member may overlap, counting clean-up time ([start_at, block_end_at)).
-- A clashing insert fails with error code 23P01 (exclusion_violation).
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_no_overlap"
  EXCLUDE USING gist (
    "staff_id" WITH =,
    tstzrange("start_at", "block_end_at", '[)') WITH &&
  ) WHERE ("status" <> 'cancelled');
--> statement-breakpoint
-- The single settings row, with the defaults from the table definition.
INSERT INTO "settings" ("id") VALUES (1) ON CONFLICT ("id") DO NOTHING;
