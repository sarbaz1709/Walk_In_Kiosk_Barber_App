import { connection } from "next/server";
import { json } from "@/lib/api";
import { databaseIsUp } from "@/lib/db";

// Uptime check. Open to everyone, and says nothing beyond up or down.
export async function GET() {
  await connection(); // always answer per request, never from a build-time copy

  const ok = await databaseIsUp();
  return json({ ok, db: ok ? "ok" : "down" }, ok ? 200 : 503);
}
