"use client";

import { useSyncExternalStore } from "react";

// Every request from the kiosk page gives up after this long (section 9).
export const FETCH_TIMEOUT_MS = 10_000;

export function timeoutSignal() {
  return AbortSignal.timeout(FETCH_TIMEOUT_MS);
}

function subscribeOnline(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

// True while the browser thinks it has a connection. Assumes online during prerender.
export function useOnline() {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

// Reloads only if the site answers, so a flaky connection never leaves the
// iPad stuck on Safari's "can't open the page" screen.
export async function reloadWhenReachable() {
  try {
    const response = await fetch("/", {
      method: "HEAD",
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    });
    if (response.ok) window.location.reload();
  } catch {
    // Not reachable yet: the caller tries again later.
  }
}
