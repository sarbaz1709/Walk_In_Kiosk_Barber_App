import type { DateTime } from "luxon";

// The slot engine (spec section 8). Pure: no database, no clock, no settings.
// All DateTimes come in already set to the business's time zone.

export type Range = { start: DateTime; end: DateTime }; // half-open [start, end)

export type StaffDay = {
  staffId: string;
  windows: Range[]; // working hours for that date
  busy: Range[]; // bookings as [start_at, block_end_at), time off as [start_at, end_at)
};

export type SlotOptions = {
  now: DateTime;
  durationMin: number;
  bufferMin: number; // the service's clean-up time
  stepMin: number; // settings.step_min
  noticeMin: number; // settings.min_notice_min (0 for the owner)
  staff: StaffDay[]; // one entry per candidate staff member
};

export type Slot = { start: DateTime; staffIds: string[] };

const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

// Rule 1: notice, inside a window, and the blocked range clashes with nothing.
export function fits(start: DateTime, day: StaffDay, o: SlotOptions): boolean {
  if (start < o.now.plus({ minutes: o.noticeMin })) return false;

  const end = start.plus({ minutes: o.durationMin });
  if (!day.windows.some((w) => start >= w.start && end <= w.end)) return false;

  const blocked = { start, end: end.plus({ minutes: o.bufferMin }) };
  return !day.busy.some((b) => overlaps(blocked, b));
}

// Rounds up to the next 5 minutes (11:52 → 11:55); a time already on 5 stays.
function roundUpTo5(time: DateTime): DateTime {
  const exact = time.second === 0 && time.millisecond === 0;
  if (exact && time.minute % 5 === 0) return time;
  return time.startOf("minute").plus({ minutes: 5 - (time.minute % 5) });
}

// Every multiple of stepMin from midnight that falls inside the window, by the wall
// clock, so a daylight-saving day still gives 10:00, 10:15, … and not shifted times.
function gridTimes(window: Range, stepMin: number): DateTime[] {
  const midnight = window.start.startOf("day");
  const first = Math.ceil((window.start.hour * 60 + window.start.minute) / stepMin) * stepMin;
  const out: DateTime[] = [];

  for (let minute = first; minute < 24 * 60; minute += stepMin) {
    const time = midnight.set({ hour: Math.floor(minute / 60), minute: minute % 60 });
    if (time >= window.end) break;
    if (time >= window.start) out.push(time);
  }
  return out;
}

// Rule 2: the grid, each window's own start, and right after every busy range.
function candidates(day: StaffDay, o: SlotOptions): DateTime[] {
  const all = day.windows.flatMap((w) => [w.start, ...gridTimes(w, o.stepMin)]);
  for (const b of day.busy) all.push(roundUpTo5(b.end));
  return all;
}

// Rule 3: every start that fits at least one staff member, sorted, with the ids of
// everyone it fits (in StaffDay order).
export function findSlots(o: SlotOptions): Slot[] {
  const byStart = new Map<number, Slot>();

  for (const day of o.staff) {
    const seen = new Set<number>();
    for (const start of candidates(day, o)) {
      const key = start.toMillis();
      if (seen.has(key) || !fits(start, day, o)) continue;
      seen.add(key);

      const slot = byStart.get(key);
      if (slot) slot.staffIds.push(day.staffId);
      else byStart.set(key, { start, staffIds: [day.staffId] });
    }
  }

  return [...byStart.values()].sort((a, b) => a.start.toMillis() - b.start.toMillis());
}

// Rule 4 ("Anyone"): fewest bookings that day; a tie goes to the owner's staff order.
export function pickStaff(
  staffIds: string[],
  bookingsToday: Record<string, number>,
  order: string[],
): string {
  const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
  const sorted = [...staffIds].sort(
    (a, b) => (bookingsToday[a] ?? 0) - (bookingsToday[b] ?? 0) || rank(a) - rank(b),
  );
  if (sorted.length === 0) throw new Error("pickStaff needs at least one staff member");
  return sorted[0];
}
