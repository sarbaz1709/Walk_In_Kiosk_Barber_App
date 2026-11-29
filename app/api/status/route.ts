import { connection } from "next/server";
import { json } from "@/lib/api";
import { requireKiosk } from "@/lib/kiosk-auth";
import { getKioskStatus } from "@/lib/hours";

export async function GET(request: Request) {
  await connection(); // always answer per request, never from a build-time copy
  const denied = requireKiosk(request);
  if (denied) return denied;
  return json(getKioskStatus());
}
