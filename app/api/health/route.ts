import { connection } from "next/server";
import { json } from "@/lib/api";
import { databaseIsUp } from "@/lib/db";
import { setmoreIsUp } from "@/lib/health";
import { getSetmoreClient } from "@/lib/setmore";

// Uptime check. Open to everyone (no kiosk cookie), and says nothing beyond up or down.
export async function GET() {
  await connection(); // always answer per request, never from a build-time copy

  // The Setmore fields go away in Part 1.1 (spec v2); db is the new check.
  const [setmoreOk, dbOk] = await Promise.all([
    setmoreIsUp(() => getSetmoreClient().listServices()),
    databaseIsUp(),
  ]);
  const ok = setmoreOk && dbOk;
  return json(
    {
      ok,
      mode: process.env.SETMORE_MODE,
      setmore: setmoreOk ? "ok" : "down",
      db: dbOk ? "ok" : "down",
    },
    ok ? 200 : 503,
  );
}
