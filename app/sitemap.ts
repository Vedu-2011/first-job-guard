import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/pageMeta";

export const SITE_PATHS = ["", "/start", "/shifts", "/shifts/check", "/paystub", "/act", "/near-me", "/method", "/research", "/story", "/about", "/more", "/extension", "/privacy"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return SITE_PATHS.flatMap((p) => [
    { url: `${SITE_URL}${p || "/"}` },
    { url: `${SITE_URL}/es${p}` },
  ]);
}
