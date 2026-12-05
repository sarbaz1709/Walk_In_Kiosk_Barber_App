import Link from "next/link";
import { AdminPage } from "@/components/admin/AdminPage";
import { MoveButtons } from "@/components/admin/MoveButtons";
import { buttonClass } from "@/components/ui/Button";
import { listStaff } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { moveStaff } from "./actions";

// Spec 3.2 "Staff": the list in display order, ↑ ↓ to reorder, a link to edit each.
export default function StaffPage() {
  return (
    <AdminPage title="Staff">
      <StaffList />
    </AdminPage>
  );
}

const servicesLabel = (n: number) => (n === 0 ? "No services" : n === 1 ? "1 service" : `${n} services`);

async function StaffList() {
  await requireAdmin();
  const staff = await listStaff();

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/staff/new" className={`max-w-[560px] ${buttonClass("secondary")}`}>
        + Add staff member
      </Link>
      {staff.length === 0 ? (
        <p className="text-body text-muted">No staff yet.</p>
      ) : (
        <ul className="border-t border-line">
          {staff.map((person, i) => (
            <li key={person.id} className="flex items-center gap-2 border-b border-line py-2">
              <Link
                href={`/admin/staff/${person.id}`}
                className="flex min-h-12 flex-1 flex-col justify-center rounded-tile focus-visible:outline-2 focus-visible:outline-ink"
              >
                <span className="text-large">
                  {person.name}
                  {!person.active && <span className="text-body text-muted"> · Hidden</span>}
                </span>
                <span className="text-small text-muted">{servicesLabel(person.serviceIds.length)}</span>
              </Link>
              <MoveButtons
                name={person.name}
                first={i === 0}
                last={i === staff.length - 1}
                up={moveStaff.bind(null, person.id, "up")}
                down={moveStaff.bind(null, person.id, "down")}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
