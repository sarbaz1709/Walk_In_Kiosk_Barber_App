import { connection } from "next/server";
import { json, serverError } from "@/lib/api";
import { getCatalog } from "@/lib/catalog";
import { getSettings } from "@/lib/settings";

// GET /api/catalog: business details, services and staff for the booking page (spec 9.1).
export async function GET() {
  await connection(); // always answer per request, never from a build-time copy
  try {
    const settings = await getSettings();
    return json(await getCatalog(settings));
  } catch (error) {
    return serverError("GET /api/catalog", error);
  }
}
