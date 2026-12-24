import type { MetadataRoute } from "next";
import { DEFAULT_THEME, themes } from "@/lib/themes";

// Installed from Chrome, the app opens full screen (standalone where full screen is unsupported).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "FlowState",
    short_name: "FlowState",
    description: "Find what's next",
    id: "/",
    start_url: "/",
    display: "fullscreen",
    display_override: ["fullscreen", "standalone"],
    background_color: "#17110F",
    theme_color: "#17110F",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
