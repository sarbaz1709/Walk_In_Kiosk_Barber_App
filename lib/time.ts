import { DateTime } from "luxon";

// Every zoned DateTime in the app is made here. The zone is the business's
// time zone from settings (spec sections 7 and 11), passed in by the caller.
const locale = "en-US";

export function nowIn(zone: string) {
  return DateTime.now().setZone(zone).setLocale(locale);
}

// "YYYY-MM-DD" of the given moment, in that moment's zone.
export function dateOf(time: DateTime) {
  return time.toFormat("yyyy-MM-dd");
}

// "14:15" on "2026-12-08", in the given zone.
export function atTime(date: string, time: string, zone: string) {
  return DateTime.fromISO(`${date}T${time}`, { zone, locale });
}

// An ISO string (any offset) as a DateTime in the given zone.
export function parseIn(iso: string, zone: string) {
  return DateTime.fromISO(iso, { zone, locale });
}

// A database timestamp (a JS Date, i.e. UTC) as a DateTime in the given zone.
export function fromDbTime(date: Date, zone: string) {
  return DateTime.fromJSDate(date, { zone }).setLocale(locale);
}

// "2026-12-08T14:15:00-06:00"
export function toIsoTime(time: DateTime) {
  return time.toFormat("yyyy-MM-dd'T'HH:mm:ssZZ");
}

// "2:15 PM"
export function timeLabel(time: DateTime) {
  return time.toFormat("h:mm a", { locale });
}

// "Tuesday, December 8"
export function longDateLabel(time: DateTime) {
  return time.toFormat("cccc, LLLL d", { locale });
}

// Labels for one day chip (spec section 3.1): "Today" / "Tomorrow" / "Tue", "Dec 8",
// and the long form for the Done screen.
export function dayLabels(date: string, zone: string, now: DateTime) {
  const day = atTime(date, "12:00", zone);
  const today = now.setZone(zone);
  const label =
    date === dateOf(today)
      ? "Today"
      : date === dateOf(today.plus({ days: 1 }))
        ? "Tomorrow"
        : day.toFormat("ccc", { locale });
  return { label, dateLabel: day.toFormat("LLL d", { locale }), longLabel: longDateLabel(day) };
}
