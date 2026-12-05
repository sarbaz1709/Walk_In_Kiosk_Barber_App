import { describe, expect, it } from "vitest";
import { atTime } from "@/lib/time";
import {
  findSlots,
  fits,
  pickStaff,
  type Range,
  type SlotOptions,
  type StaffDay,
} from "@/lib/slots/engine";

// Spec section 8. Defaults: Edmonton, Tue 2026-12-08, step 15, notice 60, buffer 0,
// one staff member "A" working 10:00–18:00, `now` = the day before.
const EDMONTON = "America/Edmonton";
const TORONTO = "America/Toronto"; // still has daylight saving (Edmonton doesn't since Nov 2026)
const DATE = "2026-12-08";

const at = (time: string, date = DATE, zone = EDMONTON) => atTime(date, time, zone);
const range = (start: string, end: string, date = DATE, zone = EDMONTON): Range => ({
  start: at(start, date, zone),
  end: at(end, date, zone),
});

function staffDay(overrides: Partial<StaffDay> = {}): StaffDay {
  return { staffId: "A", windows: [range("10:00", "18:00")], busy: [], ...overrides };
}

function options(overrides: Partial<SlotOptions> = {}): SlotOptions {
  return {
    now: at("12:00", "2026-12-07"),
    durationMin: 30,
    bufferMin: 0,
    stepMin: 15,
    noticeMin: 60,
    staff: [staffDay()],
    ...overrides,
  };
}

// "HH:mm" of every slot, in its own zone.
const times = (o: SlotOptions) => findSlots(o).map((slot) => slot.start.toFormat("HH:mm"));

// Every quarter hour from `from` through `to`, as "HH:mm".
function quarterHours(from: string, to: string) {
  const out: string[] = [];
  for (let t = at(from); t <= at(to); t = t.plus({ minutes: 15 })) out.push(t.toFormat("HH:mm"));
  return out;
}

describe("findSlots (spec section 8 table)", () => {
  it("1: empty day, 30 min: 10:00 … 17:30, 31 slots", () => {
    const result = times(options());
    expect(result).toHaveLength(31);
    expect(result).toEqual(quarterHours("10:00", "17:30"));
  });

  it("2: busy 11:00–11:45, 30 min: 10:30 fits, 10:45–11:30 excluded, next 11:45", () => {
    const result = times(options({ staff: [staffDay({ busy: [range("11:00", "11:45")] })] }));
    expect(result).toContain("10:30");
    for (const t of ["10:45", "11:00", "11:15", "11:30"]) expect(result).not.toContain(t);
    expect(result[result.indexOf("10:30") + 1]).toBe("11:45");
  });

  it("3: same busy time, service buffer 10: 10:15 fits, 10:30 excluded", () => {
    const result = times(
      options({ bufferMin: 10, staff: [staffDay({ busy: [range("11:00", "11:45")] })] }),
    );
    expect(result).toContain("10:15");
    expect(result).not.toContain("10:30");
  });

  it("4: busy 11:00–11:52, 30 min: 11:55 is a right-after slot, then 12:00", () => {
    const result = times(options({ staff: [staffDay({ busy: [range("11:00", "11:52")] })] }));
    const i = result.indexOf("11:55");
    expect(i).toBeGreaterThan(-1);
    expect(result[i - 1]).toBe("10:30");
    expect(result[i + 1]).toBe("12:00");
  });

  it("5: now 10:20 that day, 30 min: first slot 11:30", () => {
    expect(times(options({ now: at("10:20") }))[0]).toBe("11:30");
  });

  it("6: empty day, 45 min: last slot 17:15", () => {
    expect(times(options({ durationMin: 45 })).at(-1)).toBe("17:15");
  });

  it("7: windows 10:00–13:00 and 14:00–18:00, 30 min", () => {
    const result = times(
      options({ staff: [staffDay({ windows: [range("10:00", "13:00"), range("14:00", "18:00")] })] }),
    );
    expect(result).toContain("12:30");
    for (const t of ["12:45", "13:00", "13:15", "13:30", "13:45"]) expect(result).not.toContain(t);
    expect(result).toContain("14:00");
  });

  it("8: time off 15:00–16:00 as busy, 30 min: nothing from 14:35 to 15:59", () => {
    const result = times(options({ staff: [staffDay({ busy: [range("15:00", "16:00")] })] }));
    expect(result.filter((t) => t >= "14:35" && t <= "15:59")).toEqual([]);
    expect(result).toContain("14:30");
    expect(result).toContain("16:00");
  });

  it("9: no windows (day off): []", () => {
    expect(findSlots(options({ staff: [staffDay({ windows: [] })] }))).toEqual([]);
  });

  it("10: A busy 10:00–12:00, B free: 10:00 is B only, 12:00 is A and B", () => {
    const result = findSlots(
      options({
        staff: [staffDay({ busy: [range("10:00", "12:00")] }), staffDay({ staffId: "B" })],
      }),
    );
    const byTime = new Map(result.map((slot) => [slot.start.toFormat("HH:mm"), slot.staffIds]));
    expect(byTime.get("10:00")).toEqual(["B"]);
    expect(byTime.get("12:00")).toEqual(["A", "B"]);
  });

  it("11: window starts 10:10, 30 min: first slot 10:10, then 10:15", () => {
    const result = times(options({ staff: [staffDay({ windows: [range("10:10", "18:00")] })] }));
    expect(result.slice(0, 2)).toEqual(["10:10", "10:15"]);
  });

  it.each([
    ["12: spring forward", "2027-03-14"],
    ["13: fall back", "2027-11-07"],
  ])("%s (Toronto, %s): same local times as test 1", (_label, date) => {
    const result = times(
      options({
        now: at("12:00", "2027-01-01", TORONTO),
        staff: [staffDay({ windows: [range("10:00", "18:00", date, TORONTO)] })],
      }),
    );
    expect(result).toHaveLength(31);
    expect(result).toEqual(quarterHours("10:00", "17:30"));
  });
});

describe("pickStaff (spec section 8 table)", () => {
  it("14: fewest bookings that day wins", () => {
    expect(pickStaff(["A", "B"], { A: 3, B: 1 }, ["A", "B"])).toBe("B");
  });

  it("15: a tie goes to the owner's staff order", () => {
    expect(pickStaff(["A", "B"], { A: 1, B: 1 }, ["B", "A"])).toBe("B");
  });

  it("counts staff with no bookings as 0", () => {
    expect(pickStaff(["A", "B"], { A: 2 }, ["A", "B"])).toBe("B");
  });
});

describe("fits", () => {
  const day = staffDay({ busy: [range("11:00", "11:45")] });

  it("lets a booking end exactly when a busy range starts, and start exactly when one ends", () => {
    expect(fits(at("10:30"), day, options())).toBe(true);
    expect(fits(at("11:45"), day, options())).toBe(true);
  });

  it("rejects any overlap, counting the service's clean-up time", () => {
    expect(fits(at("10:31"), day, options())).toBe(false);
    expect(fits(at("10:30"), day, options({ bufferMin: 1 }))).toBe(false);
  });

  it("lets the clean-up time run past the end of the window", () => {
    expect(fits(at("17:30"), staffDay(), options({ bufferMin: 15 }))).toBe(true);
  });

  it("rejects a start inside the minimum notice", () => {
    const o = options({ now: at("10:00") });
    expect(fits(at("10:59"), staffDay(), o)).toBe(false);
    expect(fits(at("11:00"), staffDay(), o)).toBe(true);
  });

  it("rejects a start before the window or a booking that ends after it", () => {
    expect(fits(at("09:45"), staffDay(), options())).toBe(false);
    expect(fits(at("17:45"), staffDay(), options())).toBe(false);
  });
});
