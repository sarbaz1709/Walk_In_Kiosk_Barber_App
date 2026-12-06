"use server";

import { eq } from "drizzle-orm";
import { revalidatePath, updateTag } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { settings } from "@/lib/db/schema";
import { loadDemoData } from "@/lib/demo-data";
import { SETTINGS_TAG } from "@/lib/settings";
import { invalidFields, SETTINGS_ERRORS, settingsSchema, type SettingsField } from "@/lib/validation";

export type SaveSettingsResult = { ok?: true; errors?: Partial<Record<SettingsField, string>> };

// Spec 3.2 "Settings", 9.3.
export async function saveSettings(input: unknown): Promise<SaveSettingsResult> {
  await requireAdmin();
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) {
    const errors: SaveSettingsResult["errors"] = {};
    for (const field of invalidFields(parsed.error)) {
      if (field in SETTINGS_ERRORS) errors[field as SettingsField] = SETTINGS_ERRORS[field as SettingsField];
    }
    return { errors };
  }
  await getDb().update(settings).set(parsed.data).where(eq(settings.id, 1));
  updateTag(SETTINGS_TAG); // page titles and the manifest use the business name
  revalidatePath("/admin", "layout"); // the business name in the top bar
  return { ok: true };
}

// Refuses (returns false) unless there are no services and no staff.
export async function loadDemoDataAction(): Promise<boolean> {
  await requireAdmin();
  const loaded = await loadDemoData();
  if (loaded) updateTag(SETTINGS_TAG); // demo data sets the business name
  revalidatePath("/admin", "layout");
  return loaded;
}
