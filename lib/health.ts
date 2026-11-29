// The Setmore check behind /api/health, cached for 5 minutes (section 9), so an
// uptime monitor polling every few minutes never adds real load on Setmore.
const CACHE_MS = 5 * 60 * 1000;

let last: { at: number; ok: boolean } | null = null;

export async function setmoreIsUp(check: () => Promise<unknown>, now = Date.now()) {
  if (last && now - last.at < CACHE_MS) return last.ok;

  let ok = true;
  try {
    await check();
  } catch (error) {
    ok = false;
    const type = error instanceof Error ? error.name : "UnknownError";
    console.error(`[api] GET /api/health Setmore check failed: ${type}`);
  }
  last = { at: now, ok };
  return ok;
}

export function resetHealthCache() {
  last = null;
}
