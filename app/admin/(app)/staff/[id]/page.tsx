import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/AdminPage";
import { StaffForm } from "@/components/admin/StaffForm";
import { getStaff, listServices } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";

// Spec 3.2 "Edit staff member": /admin/staff/<id>, or /admin/staff/new.
export default function EditStaffPage({ params }: PageProps<"/admin/staff/[id]">) {
  return (
    <AdminPage>
      <EditStaff params={params} />
    </AdminPage>
  );
}

async function EditStaff({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [person, services] = await Promise.all([id === "new" ? null : getStaff(id), listServices()]);
  if (id !== "new" && !person) notFound();

  return (
    <>
      <h1 className="mb-6 text-title">{person ? "Edit staff member" : "New staff member"}</h1>
      <StaffForm
        services={services.map(({ id, name, active }) => ({ id, name, active }))}
        initial={
          person
            ? { id: person.id, name: person.name, active: person.active, serviceIds: person.serviceIds, hours: person.hours }
            : { id: "new", name: "", active: true, serviceIds: [], hours: [] }
        }
      />
    </>
  );
}
