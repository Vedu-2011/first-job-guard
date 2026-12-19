import type { NextConfig } from "next";

// cacheComponents is off on purpose: every page is static and all personal data lives on the device,
// so per-request prerendering adds risk without any benefit here.
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
