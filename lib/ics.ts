// One booking as an iCalendar file (RFC 5545), for "Add to calendar" (spec 9.2).
// Pure: everything it needs is passed in. Times are UTC, lines end in CRLF, text is
// escaped, and long lines are folded at 75 bytes.

export type IcsBooking = {
  uid: string; // stable per booking, e.g. the appointment id
  title: string; // "Skin fade with Alex"
  location: string; // the business name
  start: Date;
  end: Date;
  manageUrl: string; // the absolute /b/<token> link
  stamp: Date; // when the file was made (DTSTAMP)
};

// 2026-12-08T20:15:00.000Z → 20261208T201500Z
function utc(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

// Backslash, semicolon, comma and newlines must be escaped in TEXT values.
export function escapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

// Lines longer than 75 bytes (UTF-8) continue on the next line after a CRLF and a space.
export function foldLine(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

// "Skin fade", "2026-12-08" → "skin-fade-2026-12-08.ics" (plain ASCII for every browser).
export function icsFilename(serviceName: string, date: string): string {
  const slug = serviceName
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${slug || "booking"}-${date}.ics`;
}

export function bookingIcs(b: IcsBooking): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Booking App//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${b.uid}`,
    `DTSTAMP:${utc(b.stamp)}`,
    `DTSTART:${utc(b.start)}`,
    `DTEND:${utc(b.end)}`,
    `SUMMARY:${escapeText(b.title)}`,
    `LOCATION:${escapeText(b.location)}`,
    `DESCRIPTION:${escapeText(`Manage or cancel this booking: ${b.manageUrl}`)}`,
    `URL:${b.manageUrl}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
