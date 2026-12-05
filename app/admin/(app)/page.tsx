import Link from "next/link";
import { AdminPage } from "@/components/admin/AdminPage";
import { BookingActions } from "@/components/admin/BookingActions";
import { buttonClass } from "@/components/ui/Button";
import { listDay } from "@/lib/admin-bookings";
import { isId, listStaff } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { firstName, phoneLabel } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { addDays, dateOf, dayTitle, fromDbTime, nowIn, timeLabel, validDate } from "@/lib/time";

// Spec 3.2 "Bookings": one day, all staff or one, in start-time order.
export default function BookingsPage({ searchParams }: PageProps<"/admin">) {
  return (
    <AdminPage>
      <DayView searchParams={searchParams} />
    </AdminPage>
  );
}

const iconLink =
  "inline-flex size-12 items-center justify-center rounded-tile text-large focus-visible:outline-2 focus-visible:outline-ink";

async function DayView({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const [params, settings, staff] = await Promise.all([searchParams, getSettings(), listStaff()]);
  const zone = settings.timezone;
  const now = nowIn(zone);
  const today = dateOf(now);
  const date = validDate(typeof params.date === "string" ? params.date : null, zone) ?? today;
  const staffId = typeof params.staff === "string" && isId(params.staff) ? params.staff : null;
  const bookings = await listDay(date, zone, staffId);

  const href = (d: string, s: string | null = staffId) =>
    `/admin?date=${d}${s ? `&staff=${s}` : ""}`;
  const chip = (active: boolean) =>
    `inline-flex h-12 shrink-0 items-center rounded-tile border px-4 text-body ${active ? "border-ink bg-ink text-bg" : "border-line text-ink"}`;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <Link href={href(addDays(date, -1, zone))} className={iconLink} aria-label="Previous day">
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
          </Link>
          <h1 className="text-title">{dayTitle(date, zone, now)}</h1>
          <Link href={href(addDays(date, 1, zone))} className={iconLink} aria-label="Next day">
            <svg
              aria-hidden="true"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m9 18 6-6-6-6" />
            </svg>
          </Link>
          {date !== today && (
            <Link
              href={href(today)}
              className="ml-2 inline-flex h-12 items-center px-2 text-body underline"
            >
              Today
            </Link>
          )}
        </div>
        <Link
          href={`/admin/bookings/new?date=${date}`}
          className={`sm:w-auto sm:px-6 ${buttonClass("primary")}`}
        >
          + New booking
        </Link>
      </div>

      <nav aria-label="Staff" className="flex gap-2 overflow-x-auto">
        <Link
          href={href(date, null)}
          className={chip(staffId === null)}
          aria-current={staffId === null ? "page" : undefined}
        >
          All
        </Link>
        {staff.map((person) => (
          <Link
            key={person.id}
            href={href(date, person.id)}
            className={chip(staffId === person.id)}
            aria-current={staffId === person.id ? "page" : undefined}
          >
            {person.name}
          </Link>
        ))}
      </nav>

      {bookings.length === 0 ? (
        <p className="text-body text-muted">No bookings on this day.</p>
      ) : (
        <ul className="border-t border-line">
          {bookings.map((b) => {
            const start = fromDbTime(b.startAt, zone);
            const end = fromDbTime(b.endAt, zone);
            const cancelled = b.status === "cancelled";
            return (
              <li
                key={b.id}
                className={`flex flex-col gap-2 border-b border-line py-3 sm:flex-row sm:items-center sm:justify-between ${cancelled ? "text-muted" : ""}`}
              >
                <div>
                  <p className="text-body">
                    {timeLabel(start)} – {timeLabel(end)} · {b.serviceName} · {b.staffName}
                  </p>
                  <p className="text-body">
                    {b.customerName} ·{" "}
                    <a href={`tel:${b.customerPhone}`} className="underline">
                      {phoneLabel(b.customerPhone)}
                    </a>
                  </p>
                </div>
                {b.status === "booked" && (
                  <BookingActions id={b.id} firstName={firstName(b.customerName)} />
                )}
                {b.status === "arrived" && <p className="text-body">✓ Arrived</p>}
                {cancelled && <p className="text-body">Cancelled</p>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
