import { describe, expect, it } from "vitest";
import { bookingIcs, escapeText, foldLine, icsFilename } from "@/lib/ics";

const booking = {
  uid: "3f2a1b4c-0000-4000-8000-000000000001@booking-app",
  title: "Skin fade with Alex",
  location: "Northside Studio",
  start: new Date("2026-12-08T20:15:00Z"), // 2:15 PM in Edmonton
  end: new Date("2026-12-08T21:00:00Z"),
  manageUrl: "https://example.com/b/abc123",
  stamp: new Date("2026-12-05T22:00:30.123Z"),
};

describe("bookingIcs", () => {
  const ics = bookingIcs(booking);
  const lines = ics.split("\r\n");

  it("is one VEVENT inside a VCALENDAR, with CRLF line endings and a final CRLF", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("BEGIN:VEVENT");
    expect(lines.at(-2)).toBe("END:VCALENDAR");
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toMatch(/[\r\n]/); // no bare LF or CR
  });

  it("writes times in UTC", () => {
    expect(lines).toContain("DTSTART:20261208T201500Z");
    expect(lines).toContain("DTEND:20261208T210000Z");
    expect(lines).toContain("DTSTAMP:20261205T220030Z");
  });

  it("has the title, the business as location, and the manage link", () => {
    expect(lines).toContain("SUMMARY:Skin fade with Alex");
    expect(lines).toContain("LOCATION:Northside Studio");
    expect(lines).toContain("URL:https://example.com/b/abc123");
    expect(ics).toContain("DESCRIPTION:Manage or cancel this booking: https://example.com/b/abc123");
    expect(lines).toContain(`UID:${booking.uid}`);
  });

  it("escapes text values", () => {
    const tricky = bookingIcs({ ...booking, title: "Cut, wash; style\\more", location: "Line 1\nLine 2" });
    expect(tricky).toContain("SUMMARY:Cut\\, wash\\; style\\\\more");
    expect(tricky).toContain("LOCATION:Line 1\\nLine 2");
  });

  it("keeps every line within 75 bytes", () => {
    const long = bookingIcs({ ...booking, location: "Ñorthside Studio Café ".repeat(10) });
    for (const line of long.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe("icsFilename", () => {
  it.each([
    ["Skin fade", "skin-fade-2026-12-08.ics"],
    ["Beard Trim & Line-up", "beard-trim-line-up-2026-12-08.ics"],
    ["Coupe Élégante", "coupe-elegante-2026-12-08.ics"],
    ["✂️", "booking-2026-12-08.ics"],
  ])("%s → %s", (name, file) => {
    expect(icsFilename(name, "2026-12-08")).toBe(file);
  });
});

describe("text helpers", () => {
  it("escapes backslash, semicolon, comma and newlines", () => {
    expect(escapeText("a\\b;c,d\ne\r\nf")).toBe("a\\\\b\\;c\\,d\\ne\\nf");
  });

  it("folds long lines and unfolds back to the original", () => {
    const line = `DESCRIPTION:${"é".repeat(100)}`;
    const folded = foldLine(line);
    expect(folded).toContain("\r\n ");
    expect(folded.replace(/\r\n /g, "")).toBe(line); // unfolding restores it
    expect(foldLine("SHORT:line")).toBe("SHORT:line");
  });
});
