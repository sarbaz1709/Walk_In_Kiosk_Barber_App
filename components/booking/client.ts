import type { BookingSummary, Catalog, DayDTO, StaffChoice } from "./types";

// The booking page's calls to our API. Every request gives up after 10 s (spec 3.2).
const TIMEOUT_MS = 10_000;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | null,
    readonly body: Record<string, unknown> | null,
  ) {
    super(`Request failed: ${status} ${code ?? ""}`);
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS), ...init });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const code = body && typeof body.error === "string" ? body.error : null;
    throw new ApiError(response.status, code, body);
  }
  return body as T;
}

export const getCatalog = () => request<Catalog>("/api/catalog");

export const getDays = (serviceId: string, staffId: StaffChoice) =>
  request<{ days: DayDTO[] }>(
    `/api/availability?service=${encodeURIComponent(serviceId)}&staff=${encodeURIComponent(staffId)}`,
  ).then((data) => data.days);

export type BookingInput = {
  service: string;
  staff: StaffChoice;
  start: string;
  name: string;
  phone: string; // 10 digits
};

export const postBooking = (input: BookingInput) =>
  request<BookingSummary>("/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
