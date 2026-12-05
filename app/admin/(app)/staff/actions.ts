"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  deleteStaff as deleteStaffRow,
  getStaff,
  isId,
  move,
  saveStaff as saveStaffRow,
} from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { formErrors, STAFF_ERRORS, staffSchema } from "@/lib/validation";
import type { FormResult } from "../services/actions";

// id: an existing staff member's id, or "new". Saves their details, services and weekly
// hours together, then goes back to the list (spec 3.2, 9.3).
export async function saveStaff(id: string, input: unknown): Promise<FormResult> {
  await requireAdmin();
  if (id !== "new" && !isId(id)) return { error: "We couldn't find this staff member." };
  const parsed = staffSchema.safeParse(input);
  if (!parsed.success) return { errors: formErrors(parsed.error, STAFF_ERRORS) };

  const saved = await saveStaffRow(id === "new" ? null : id, parsed.data);
  if (!saved) return { error: "We couldn't find this staff member." };
  revalidatePath("/admin/staff");
  redirect("/admin/staff");
}

// Refused while they have upcoming bookings (spec 3.2).
export async function deleteStaff(id: string): Promise<FormResult> {
  await requireAdmin();
  const person = await getStaff(id);
  const result = await deleteStaffRow(id, new Date());
  if (result === "has-bookings") {
    return { error: `${person?.name ?? "This person"} has upcoming bookings. Cancel them first.` };
  }
  revalidatePath("/admin/staff");
  redirect("/admin/staff");
}

export async function moveStaff(id: string, direction: "up" | "down") {
  await requireAdmin();
  if (direction !== "up" && direction !== "down") return;
  await move("staff", id, direction);
  revalidatePath("/admin/staff");
}
