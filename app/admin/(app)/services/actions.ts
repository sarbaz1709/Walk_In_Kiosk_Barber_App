"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  deleteService as deleteServiceRow,
  isId,
  move,
  saveService as saveServiceRow,
} from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { formErrors, SERVICE_ERRORS, serviceSchema } from "@/lib/validation";

export type FormResult = { errors?: Record<string, string>; error?: string };

// id: an existing service's id, or "new". Redirects to the list when saved (spec 3.2, 9.3).
export async function saveService(id: string, input: unknown): Promise<FormResult> {
  await requireAdmin();
  if (id !== "new" && !isId(id)) return { error: "We couldn't find this service." };
  const parsed = serviceSchema.safeParse(input);
  if (!parsed.success) return { errors: formErrors(parsed.error, SERVICE_ERRORS) };

  const { price, ...data } = parsed.data;
  const saved = await saveServiceRow(id === "new" ? null : id, { ...data, priceCents: price });
  if (!saved) return { error: "We couldn't find this service." };
  revalidatePath("/admin/services");
  redirect("/admin/services");
}

export async function deleteService(id: string): Promise<FormResult> {
  await requireAdmin();
  await deleteServiceRow(id);
  revalidatePath("/admin/services");
  redirect("/admin/services");
}

export async function moveService(id: string, direction: "up" | "down") {
  await requireAdmin();
  if (direction !== "up" && direction !== "down") return;
  await move("services", id, direction);
  revalidatePath("/admin/services");
}
