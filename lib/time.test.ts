import { afterEach, describe, expect, it, vi } from "vitest";
import {
  addDays,
  atTime,
  dateOf,
  dayLabels,
  dayTitle,
  validDate,
  fromDbTime,
  nowIn,
  parseIn,
  timeLabel,
  toIsoTime,
} from "@/lib/time";

// Alberta stopped changing clocks in November 2026 (tz data 2026e): Edmonton is
// UTC-6 all year from then on. Daylight-saving checks use Toronto, which still changes.
const EDMONTON = "America/Edmonton";
const TORONTO = "America/Toronto";

afterEach(() => {
  vi.useRealTimers();
});

describe("time helpers", () => {
  it("uses the business's date, not UTC's, late in the evening", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-09T05:00:00Z")); // 11:00 PM on Dec 8 in Edmonton
    expect(dateOf(nowIn(EDMONTON))).toBe("2026-12-08");
    expect(dateOf(nowIn("Europe/London"))).toBe("2026-12-09");
  });

  it("builds a wall-clock time in the given zone", () => {
    const time = atTime("2026-12-08", "14:15", EDMONTON);
    expect(toIsoTime(time)).toBe("2026-12-08T14:15:00-06:00");
    expect(timeLabel(time)).toBe("2:15 PM");
  });

  it("follows daylight saving where the zone has it", () => {
    expect(toIsoTime(atTime("2027-03-13", "09:00", TORONTO))).toBe("2027-03-13T09:00:00-05:00");
    expect(toIsoTime(atTime("2027-03-15", "09:00", TORONTO))).toBe("2027-03-15T09:00:00-04:00");
  });

  it("parses any offset into the given zone", () => {
    const time = parseIn("2026-12-08T20:15:00Z", EDMONTON);
    expect(time.zoneName).toBe(EDMONTON);
    expect(toIsoTime(time)).toBe("2026-12-08T14:15:00-06:00");
  });

  it("reads a database timestamp into the given zone", () => {
    const time = fromDbTime(new Date("2026-12-08T20:15:00Z"), EDMONTON);
    expect(time.zoneName).toBe(EDMONTON);
    expect(toIsoTime(time)).toBe("2026-12-08T14:15:00-06:00");
  });

  it("labels day chips: Today, Tomorrow, then the weekday", () => {
    const now = atTime("2026-12-07", "23:30", EDMONTON); // Monday night
    expect(dayLabels("2026-12-07", EDMONTON, now)).toEqual({
      label: "Today",
      dateLabel: "Dec 7",
      longLabel: "Monday, December 7",
    });
    expect(dayLabels("2026-12-08", EDMONTON, now).label).toBe("Tomorrow");
    expect(dayLabels("2026-12-09", EDMONTON, now)).toEqual({
      label: "Wed",
      dateLabel: "Dec 9",
      longLabel: "Wednesday, December 9",
    });
  });

  it("adds days by the calendar, across months and daylight saving", () => {
    expect(addDays("2026-12-31", 1, EDMONTON)).toBe("2027-01-01");
    expect(addDays("2026-12-01", -1, EDMONTON)).toBe("2026-11-30");
    expect(addDays("2027-03-13", 1, TORONTO)).toBe("2027-03-14");
    expect(addDays("2027-03-14", 1, TORONTO)).toBe("2027-03-15");
  });

  it("accepts only real dates from the URL", () => {
    expect(validDate("2026-12-08", EDMONTON)).toBe("2026-12-08");
    expect(validDate("2026-02-30", EDMONTON)).toBeNull();
    expect(validDate("2026-12-8", EDMONTON)).toBeNull();
    expect(validDate("tomorrow", EDMONTON)).toBeNull();
    expect(validDate(null, EDMONTON)).toBeNull();
  });

  it("titles the admin day view", () => {
    const now = atTime("2026-12-05", "23:30", EDMONTON); // Saturday night
    expect(dayTitle("2026-12-05", EDMONTON, now)).toBe("Today, Sat Dec 5");
    expect(dayTitle("2026-12-06", EDMONTON, now)).toBe("Tomorrow, Sun Dec 6");
    expect(dayTitle("2026-12-04", EDMONTON, now)).toBe("Yesterday, Fri Dec 4");
    expect(dayTitle("2026-12-08", EDMONTON, now)).toBe("Tue Dec 8");
  });

  it("labels midnight and noon", () => {
    expect(timeLabel(atTime("2026-12-08", "00:00", EDMONTON))).toBe("12:00 AM");
    expect(timeLabel(atTime("2026-12-08", "12:00", EDMONTON))).toBe("12:00 PM");
  });
});
