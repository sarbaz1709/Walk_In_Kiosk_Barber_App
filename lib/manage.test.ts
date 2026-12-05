import { describe, expect, it } from "vitest";
import { manageView, type ManagedBooking } from "@/lib/manage";

const booking: ManagedBooking = {
  id: "a",
  serviceName: "Haircut",
  staffName: "Alex",
  startAt: new Date("2026-12-08T20:00:00Z"),
  endAt: new Date("2026-12-08T20:30:00Z"),
  customerName: "Carlos Mendes",
  status: "booked",
};
const before = new Date("2026-12-08T19:59:59Z");

describe("manageView", () => {
  it("is active (cancellable) for a booked, upcoming booking", () => {
    expect(manageView(booking, before)).toBe("active");
  });

  it("is not-found without a booking", () => {
    expect(manageView(null, before)).toBe("not-found");
  });

  it("is cancelled even if the time has passed", () => {
    expect(manageView({ ...booking, status: "cancelled" }, new Date("2027-01-01Z"))).toBe("cancelled");
  });

  it("is passed from the start time on", () => {
    expect(manageView(booking, new Date("2026-12-08T20:00:00Z"))).toBe("passed");
    expect(manageView({ ...booking, status: "arrived" }, new Date("2026-12-08T20:10:00Z"))).toBe("passed");
  });

  it("is arrived (no Cancel button) when checked in early", () => {
    expect(manageView({ ...booking, status: "arrived" }, before)).toBe("arrived");
  });
});
