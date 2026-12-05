// Labels shown to people, per the copy rules in spec section 3.

const wholeDollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const dollarsAndCents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

// 4500 → "$45", 1250 → "$12.50", null → null (no price shown).
export function priceLabel(cents: number | null): string | null {
  if (cents === null) return null;
  return cents % 100 === 0 ? wholeDollars.format(cents / 100) : dollarsAndCents.format(cents / 100);
}

// 45 → "45 min", 60 → "1 hr", 90 → "1 hr 30 min".
export function durationLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}

// "+14035550123" or "4035550123" → "(403) 555-0123".
export function phoneLabel(phone: string): string {
  const digits = phone.replace(/\D/g, "").slice(-10);
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// The contact line under every step (spec section 2).
export function contactLine(phoneLabelText: string | null): string {
  return phoneLabelText ? `Questions? Call ${phoneLabelText}.` : "Please contact us.";
}

// "Carlos Mendes" → "Carlos" (the Done greeting).
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0];
}
