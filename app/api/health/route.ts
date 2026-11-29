import { connection } from "next/server";
import { json } from "@/lib/api";
import { setmoreIsUp } from "@/lib/health";
import { getSetmoreClient } from "@/lib/setmore";

// Uptime check. Open to everyone (no kiosk cookie), and says nothing beyond up or down.
export async function GET() {
  await connection(); // always answer per request, never from a build-time copy

  const ok = await setmoreIsUp(() => getSetmoreClient().listServices());
  return json(
    { ok, mode: process.env.SETMORE_MODE, setmore: ok ? "ok" : "down" },
    ok ? 200 : 503,
  );
}
