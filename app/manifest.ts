import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Tawreedy",
    short_name: "Tawreedy",
    description: "Global B2B marketplace for manufacturers and suppliers selling to the Middle East",
    start_url: "/",
    display: "browser",
    background_color: "#ffffff",
    theme_color: "#123A63",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
