// At most 10 bookings per 10 minutes (section 12). Kept in server memory, so
// each serverless instance counts on its own: enough to stop a stuck button or a prank.
const LIMIT = 10;
const WINDOW_MS = 10 * 60 * 1000;

let recent: number[] = [];

// Records an attempt and returns true if it's allowed, false if the limit is reached.
export function allowBooking(now = Date.now()): boolean {
  recent = recent.filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) return false;
  recent.push(now);
  return true;
}

export function resetSpeedBump() {
  recent = [];
}
