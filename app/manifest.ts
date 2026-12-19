import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "First Job Guard",
    short_name: "Job Guard",
    description: "Check your shifts and paystub against the rules for your age.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFF8EB",
    theme_color: "#FFD43B",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
