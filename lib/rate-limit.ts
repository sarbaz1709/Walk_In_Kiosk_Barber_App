// A small in-memory limiter: at most `limit` attempts per `key` in any `windowMs`.
// Each serverless instance counts on its own, which is enough to stop a stuck
// button, a prank or a password guesser (spec section 12).
const attempts = new Map<string, number[]>();

// Records an attempt and returns true if it's allowed, false if the limit is reached.
export function allow(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const recent = (attempts.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    attempts.set(key, recent);
    return false;
  }
  recent.push(now);
  attempts.set(key, recent);
  return true;
}

export function resetRateLimits() {
  attempts.clear();
}
