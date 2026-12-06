import { eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/lib/db";
import { settings, type Settings } from "@/lib/db/schema";

// The single settings row (id = 1), created by the first migrations.
export async function getSettings(): Promise<Settings> {
  const [row] = await getDb().select().from(settings).where(eq(settings.id, 1)).limit(1);
  if (!row) throw new Error("Settings row is missing: run npm run db:migrate");
  return row;
}

// Cache tag for anything built from settings. Saving Settings (or loading demo data)
// calls updateTag(SETTINGS_TAG), so page titles and the manifest change straight away.
export const SETTINGS_TAG = "settings";

// The business name for page titles and the web app manifest. Cached, so pages that are
// otherwise prerendered keep their title in the prerendered HTML (Cache Components).
export async function getBusinessName(): Promise<string> {
  "use cache";
  cacheTag(SETTINGS_TAG);
  cacheLife("hours");
  return (await getSettings()).businessName;
}
