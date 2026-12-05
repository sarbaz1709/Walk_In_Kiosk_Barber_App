import { z } from "zod";

// Field rules shared by the public booking page and the admin (spec section 3).
// The full booking schema is built from these in Part 3.

// Letters in any language, spaces, hyphens, apostrophes and periods; starts with a letter.
const NAME = /^\p{L}[\p{L} .'’-]*$/u;

export const customerName = z.string().trim().min(1).max(60).regex(NAME);

// 10 digits, stored as +1XXXXXXXXXX.
export const phone = z
  .string()
  .regex(/^\d{10}$/)
  .transform((digits) => `+1${digits}`);
