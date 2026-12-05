// A small in-memory limiter: at most `limit` events per `key` in any `windowMs`.
// Each serverless instance counts on its own, which is enough to stop a stuck
// button, a prank or a password guesser (spec section 12).
const events = new Map<string, number[]>();

function recent(key: string, windowMs: number, now: number): number[] {
  const list = (events.get(key) ?? []).filter((time) => now - time < windowMs);
  if (list.length > 0) events.set(key, list);
  else events.delete(key);
  return list;
}

// True when the key already has `limit` events in the window. Records nothing.
export function isLimited(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  return recent(key, windowMs, now).length >= limit;
}

// Records one event (e.g. a failed login).
export function record(key: string, now = Date.now()) {
  events.set(key, [...(events.get(key) ?? []), now]);
}

// Records an attempt and returns true if it's allowed, false if the limit is reached.
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (isLimited(key, limit, windowMs, now)) return false;
  record(key, now);
  return true;
}

export function resetRateLimits() {
  events.clear();
}
