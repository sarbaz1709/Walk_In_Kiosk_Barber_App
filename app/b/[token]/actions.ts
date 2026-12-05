"use server";

import { cancelByToken, type CancelResult } from "@/lib/manage";

// The customer's Cancel button on /b/<token> (spec 9.2). The token is the only key:
// it's 32 random bytes, known only to the customer.
export async function cancelBooking(token: string): Promise<CancelResult | "error"> {
  if (typeof token !== "string") return "not-found";
  try {
    return await cancelByToken(token, new Date());
  } catch (error) {
    // Class and database code only: never the message (it can hold customer data).
    const cause = error instanceof Error ? error.cause : undefined;
    const code = typeof cause === "object" && cause && "code" in cause ? ` (${String(cause.code)})` : "";
    console.error(`[action] cancelBooking failed: ${error instanceof Error ? error.constructor.name : "UnknownError"}${code}`);
    return "error";
  }
}
