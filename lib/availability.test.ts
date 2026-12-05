import { describe, expect, it } from "vitest";
import {
  bookingWindow,
  buildDays,
  datesBetween,
  toDayDTOs,
  windowsFor,
  type AvailabilityData,
} from "@/lib/availability";
import { atTime } from "@/lib/time";

const EDMONTON = "America/Edmonton";
const TORONTO = "America/Toronto";
const hhmm = (r: { start: { toFormat: (f: string) => string }; end: { toFormat: (f: string) => string } }) =>
  `${r.start.toFormat("HH:mm")}-${r.end.toFormat("HH:mm")}`;

describe("windowsFor", () => {
  const hours = [
    { weekday: 2, startTime: "14:00", endTime: "18:00" }, // Tuesday afternoon
    { weekday: 2, startTime: "09:00", endTime: "12:00" }, // Tuesday morning
    { weekday: 3, startTime: "10:00", endTime: "16:00" }, // Wednesday
  ];

  it("returns only that weekday's ranges, earliest first", () => {
    const windows = windowsFor("2026-12-08", hours, EDMONTON); // a Tuesday
    expect(windows.map(hhmm)).toEqual(["09:00-12:00", "14:00-18:00"]);
    expect(windows[0].start.zoneName).toBe(EDMONTON);
  });

  it("returns [] on a day with no hours", () => {
    expect(windowsFor("2026-12-13", hours, EDMONTON)).toEqual([]); // a Sunday
  });

  it("spec section 8: on the spring-forward day, 01:00–04:00 is one 120-minute window", () => {
    const windows = windowsFor(
      "2027-03-14",
      [{ weekday: 7, startTime: "01:00", endTime: "04:00" }],
      TORONTO,
    );
    expect(windows).toHaveLength(1);
    expect(windows[0].end.diff(windows[0].start, "minutes").minutes).toBe(120);
  });
});

describe("booking window dates", () => {
  it("runs from today through today + maxDaysAhead - 1", () => {
    const now = atTime("2026-12-08", "15:00", EDMONTON);
    expect(bookingWindow(now, 30)).toEqual({ fromDate: "2026-12-08", toDate: "2027-01-06" });
    expect(bookingWindow(now, 1)).toEqual({ fromDate: "2026-12-08", toDate: "2026-12-08" });
  });

  it("uses the business's date late in the evening", () => {
    const now = atTime("2026-12-08", "23:30", EDMONTON); // already Dec 9 in UTC
    expect(bookingWindow(now, 2)).toEqual({ fromDate: "2026-12-08", toDate: "2026-12-09" });
  });

  it("lists every date in between, across months and daylight-saving days", () => {
    expect(datesBetween("2026-12-30", "2027-01-02", EDMONTON)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(datesBetween("2027-03-13", "2027-03-15", TORONTO)).toEqual([
      "2027-03-13",
      "2027-03-14",
      "2027-03-15",
    ]);
    expect(datesBetween("2026-12-08", "2027-01-06", EDMONTON)).toHaveLength(30);
  });
});

describe("buildDays", () => {
  // Alex and Sam work Tue 2026-12-08 and Wed 2026-12-09, 10:00–12:00.
  const utc = (local: string) => atTime(local.slice(0, 10), local.slice(11), EDMONTON).toJSDate();
  const workdays = (staffId: string) =>
    [2, 3].map((weekday) => ({ staffId, weekday, startTime: "10:00", endTime: "12:00" }));

  function data(overrides: Partial<AvailabilityData> = {}): AvailabilityData {
    return {
      service: { id: "svc", name: "Haircut", durationMin: 30, bufferMin: 0, priceCents: 3500 },
      staff: [
        { id: "alex", name: "Alex" },
        { id: "sam", name: "Sam" },
      ],
      hours: [...workdays("alex"), ...workdays("sam")],
      timeOff: [],
      appointments: [],
      ...overrides,
    };
  }

  const options = {
    dates: ["2026-12-08", "2026-12-09", "2026-12-10"],
    zone: EDMONTON,
    now: atTime("2026-12-01", "09:00", EDMONTON),
    noticeMin: 60,
    stepMin: 15,
  };

  const slotsOf = (day: ReturnType<typeof buildDays>[number]) =>
    day.slots.map((s) => `${s.start.toFormat("HH:mm")} ${s.staffIds.join("+")}`);

  it("gives every date, with both staff on each working slot and none on a day off", () => {
    const [tue, wed, thu] = buildDays(data(), options);
    expect(tue.date).toBe("2026-12-08");
    expect(slotsOf(tue)).toEqual([
      "10:00 alex+sam",
      "10:15 alex+sam",
      "10:30 alex+sam",
      "10:45 alex+sam",
      "11:00 alex+sam",
      "11:15 alex+sam",
      "11:30 alex+sam",
    ]);
    expect(slotsOf(wed)).toHaveLength(7);
    expect(thu.slots).toEqual([]);
  });

  it("blocks a booking (with its clean-up time) for that staff member only, and counts it", () => {
    const [tue, wed] = buildDays(
      data({
        appointments: [
          // 10:30–11:00 plus 15 min clean-up: Alex is blocked until 11:15
          { staffId: "alex", startAt: utc("2026-12-08T10:30"), blockEndAt: utc("2026-12-08T11:15") },
        ],
      }),
      options,
    );
    expect(slotsOf(tue)).toEqual([
      "10:00 alex+sam",
      "10:15 sam",
      "10:30 sam",
      "10:45 sam",
      "11:00 sam",
      "11:15 alex+sam",
      "11:30 alex+sam",
    ]);
    expect(tue.bookingCounts).toEqual({ alex: 1, sam: 0 });
    expect(wed.bookingCounts).toEqual({ alex: 0, sam: 0 });
  });

  it("uses the service's own clean-up time for new bookings", () => {
    const [tue] = buildDays(
      data({
        service: { id: "svc", name: "Colour", durationMin: 30, bufferMin: 15, priceCents: null },
        appointments: [
          { staffId: "alex", startAt: utc("2026-12-08T11:00"), blockEndAt: utc("2026-12-08T11:30") },
          { staffId: "sam", startAt: utc("2026-12-08T11:00"), blockEndAt: utc("2026-12-08T11:30") },
        ],
      }),
      options,
    );
    // 10:15 + 30 min + 15 clean-up = 11:00: fits. 10:30 would run to 11:15: doesn't.
    expect(slotsOf(tue)).toEqual(["10:00 alex+sam", "10:15 alex+sam", "11:30 alex+sam"]);
  });

  it("applies one person's time off to them, and everyone's to all", () => {
    const [tue, wed] = buildDays(
      data({
        timeOff: [
          { staffId: "sam", startAt: utc("2026-12-08T10:00"), endAt: utc("2026-12-08T11:00") },
          { staffId: null, startAt: utc("2026-12-09T00:00"), endAt: utc("2026-12-10T00:00") },
        ],
      }),
      options,
    );
    expect(slotsOf(tue).slice(0, 2)).toEqual(["10:00 alex", "10:15 alex"]);
    expect(slotsOf(tue)).toContain("11:00 alex+sam");
    expect(wed.slots).toEqual([]);
  });

  it("returns days with no slots when nobody offers the service", () => {
    const days = buildDays(data({ staff: [], hours: [] }), options);
    expect(days.map((d) => d.slots)).toEqual([[], [], []]);
  });

  it("toDayDTOs keeps only days with times, with labels and ISO starts", () => {
    const now = atTime("2026-12-08", "08:00", EDMONTON);
    const dtos = toDayDTOs(buildDays(data(), options), EDMONTON, now);
    expect(dtos.map((d) => d.date)).toEqual(["2026-12-08", "2026-12-09"]); // Thursday has none
    expect(dtos[0]).toMatchObject({
      label: "Today",
      dateLabel: "Dec 8",
      longLabel: "Tuesday, December 8",
    });
    expect(dtos[1].label).toBe("Tomorrow");
    expect(dtos[0].slots[0]).toEqual({ start: "2026-12-08T10:00:00-06:00", label: "10:00 AM" });
  });
});
