import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./lib/server/headers";

// cacheComponents is off on purpose: every page is static and all personal data lives on the device,
// so per-request prerendering adds risk without any benefit here.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  headers: async () => [{ source: "/:path*", headers: SECURITY_HEADERS }],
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
