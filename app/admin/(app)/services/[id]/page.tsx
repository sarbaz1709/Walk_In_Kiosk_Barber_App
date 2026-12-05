import { notFound } from "next/navigation";
import { AdminPage } from "@/components/admin/AdminPage";
import { ServiceForm } from "@/components/admin/ServiceForm";
import { getService, listStaff } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";

// Spec 3.2 "Edit service": /admin/services/<id>, or /admin/services/new.
export default function EditServicePage({ params }: PageProps<"/admin/services/[id]">) {
  return (
    <AdminPage>
      <EditService params={params} />
    </AdminPage>
  );
}

async function EditService({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [service, staff] = await Promise.all([id === "new" ? null : getService(id), listStaff()]);
  if (id !== "new" && !service) notFound();

  return (
    <>
      <h1 className="mb-6 text-title">{service ? "Edit service" : "New service"}</h1>
      <ServiceForm
        staff={staff.map(({ id, name, active }) => ({ id, name, active }))}
        initial={
          service
            ? {
                id: service.id,
                name: service.name,
                durationMin: String(service.durationMin),
                price: service.priceCents === null ? "" : (service.priceCents / 100).toFixed(service.priceCents % 100 ? 2 : 0),
                bufferMin: String(service.bufferMin),
                staffIds: service.staffIds,
                active: service.active,
              }
            : { id: "new", name: "", durationMin: "30", price: "", bufferMin: "0", staffIds: [], active: true }
        }
      />
    </>
  );
}
