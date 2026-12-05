import { AdminPage } from "@/components/admin/AdminPage";
import { NewBookingForm } from "@/components/admin/NewBookingForm";
import { requireAdmin } from "@/lib/admin-auth";
import { getCatalog } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";
import { addDays, dateOf, nowIn, validDate } from "@/lib/time";

// Spec 3.2 "New booking" (/admin/bookings/new?date=…), for phone-in customers.
export default function NewBookingPage({ searchParams }: PageProps<"/admin/bookings/new">) {
  return (
    <AdminPage title="New booking">
      <NewBooking searchParams={searchParams} />
    </AdminPage>
  );
}

async function NewBooking({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [params, settings] = await Promise.all([searchParams, getSettings()]);
  const catalog = await getCatalog(settings); // active services with active staff, owner's order
  const zone = settings.timezone;
  const today = dateOf(nowIn(zone));
  const maxDate = addDays(today, 364, zone);
  const asked = validDate(typeof params.date === "string" ? params.date : null, zone);
  const initialDate = asked && asked >= today && asked <= maxDate ? asked : today;

  if (catalog.services.length === 0) {
    return <p className="text-body text-muted">Add a service and the staff who do it first.</p>;
  }
  return (
    <NewBookingForm
      services={catalog.services.map(({ id, name, staffIds }) => ({ id, name, staffIds }))}
      staff={catalog.staff}
      initialDate={initialDate}
      minDate={today}
      maxDate={maxDate}
    />
  );
}
