import Link from "next/link";
import { AdminPage } from "@/components/admin/AdminPage";
import { MoveButtons } from "@/components/admin/MoveButtons";
import { buttonClass } from "@/components/ui/Button";
import { listServices, listStaff } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { durationLabel, priceLabel } from "@/lib/format";
import { moveService } from "./actions";

// Spec 3.2 "Services": the list in display order, ↑ ↓ to reorder, a link to edit each.
export default function ServicesPage() {
  return (
    <AdminPage title="Services">
      <ServiceList />
    </AdminPage>
  );
}

async function ServiceList() {
  await requireAdmin();
  const [services, staff] = await Promise.all([listServices(), listStaff()]);
  const staffName = (id: string) => staff.find((person) => person.id === id)?.name;

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/services/new" className={`max-w-[560px] ${buttonClass("secondary")}`}>
        + Add service
      </Link>
      {services.length === 0 ? (
        <p className="text-body text-muted">No services yet.</p>
      ) : (
        <ul className="border-t border-line">
          {services.map((service, i) => {
            const price = priceLabel(service.priceCents);
            const who = service.staffIds.map(staffName).filter(Boolean).join(", ");
            return (
              <li key={service.id} className="flex items-center gap-2 border-b border-line py-2">
                <Link
                  href={`/admin/services/${service.id}`}
                  className="flex min-h-12 flex-1 flex-col justify-center rounded-tile focus-visible:outline-2 focus-visible:outline-ink"
                >
                  <span className="text-large">
                    {service.name}
                    {!service.active && <span className="text-body text-muted"> · Hidden</span>}
                  </span>
                  <span className="text-small text-muted">
                    {durationLabel(service.durationMin)}
                    {price && ` · ${price}`} · {who || "No staff"}
                  </span>
                </Link>
                <MoveButtons
                  name={service.name}
                  first={i === 0}
                  last={i === services.length - 1}
                  up={moveService.bind(null, service.id, "up")}
                  down={moveService.bind(null, service.id, "down")}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
