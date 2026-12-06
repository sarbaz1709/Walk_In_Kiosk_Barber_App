import type { MetadataRoute } from "next";

// "Add to Home Screen" on a phone: "Bookd" under the icon, opening full screen.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Bookd",
    short_name: "Bookd",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
  };
}
