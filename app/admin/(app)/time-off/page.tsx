import { AdminPage } from "@/components/admin/AdminPage";
import { TimeOffForm } from "@/components/admin/TimeOffForm";
import { listTimeOff } from "@/lib/admin-bookings";
import { listStaff } from "@/lib/admin-catalog";
import { requireAdmin } from "@/lib/admin-auth";
import { getSettings } from "@/lib/settings";
import { dateOf, fromDbTime, nowIn, timeLabel } from "@/lib/time";
import { removeTimeOff } from "./actions";

// Spec 3.2 "Time off": what's coming up, and the form to add more.
export default function TimeOffPage() {
  return (
    <AdminPage title="Time off">
      <TimeOff />
    </AdminPage>
  );
}

async function TimeOff() {
  await requireAdmin();
  const [settings, staff] = await Promise.all([getSettings(), listStaff()]);
  const zone = settings.timezone;
  const now = nowIn(zone);
  const rows = await listTimeOff(now.toJSDate());

  // "Tue, Dec 8 · 12:00 PM – 2:00 PM", or with both dates when it spans days.
  const when = (startAt: Date, endAt: Date) => {
    const start = fromDbTime(startAt, zone);
    const end = fromDbTime(endAt, zone);
    const day = (t: typeof start) => t.toFormat("ccc, LLL d");
    return dateOf(start) === dateOf(end)
      ? `${day(start)} · ${timeLabel(start)} – ${timeLabel(end)}`
      : `${day(start)}, ${timeLabel(start)} – ${day(end)}, ${timeLabel(end)}`;
  };

  return (
    <div className="flex flex-col gap-10">
      {rows.length === 0 ? (
        <p className="text-body text-muted">No upcoming time off.</p>
      ) : (
        <ul className="border-t border-line">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex items-center justify-between gap-3 border-b border-line py-3"
            >
              <div>
                <p className="text-body">
                  {row.staffName ?? "Everyone"} · {when(row.startAt, row.endAt)}
                </p>
                {row.note && <p className="text-small text-muted">{row.note}</p>}
              </div>
              <form action={removeTimeOff.bind(null, row.id)}>
                <button
                  type="submit"
                  className="inline-flex h-12 items-center rounded-tile border border-line px-4 text-body focus-visible:outline-2 focus-visible:outline-ink active:scale-[0.98] motion-reduce:active:scale-100"
                >
                  Remove
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <section className="flex flex-col gap-4 border-t border-line pt-8">
        <h2 className="text-large">+ Add time off</h2>
        <TimeOffForm staff={staff.map(({ id, name }) => ({ id, name }))} today={dateOf(now)} />
      </section>
    </div>
  );
}
