import type { MetadataRoute } from "next";
import { getBusinessName } from "@/lib/settings";

// "Add to Home Screen" on a phone: the business name under the icon, full screen.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const name = await getBusinessName();
  return {
    name,
    // Home screens show about 12 characters; fall back to the first word.
    short_name: name.length <= 12 ? name : name.split(/\s+/)[0].slice(0, 12),
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
  };
}
