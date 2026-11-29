import type { MetadataRoute } from "next";

// Lets the home-screen app open full screen, without Safari's address bar.
// No start_url on purpose: the icon opens the address it was added from.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Walk-ins",
    short_name: "Walk-ins",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
  };
}
