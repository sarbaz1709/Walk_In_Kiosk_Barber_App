import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { settings, type Settings } from "@/lib/db/schema";

// The single settings row (id = 1), created by the first migrations.
export async function getSettings(): Promise<Settings> {
  const [row] = await getDb().select().from(settings).where(eq(settings.id, 1)).limit(1);
  if (!row) throw new Error("Settings row is missing: run npm run db:migrate");
  return row;
}
