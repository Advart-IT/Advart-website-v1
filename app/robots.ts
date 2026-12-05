import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

// Written once at build time (static export).
export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
    ],
    sitemap: [
      `${SITE_URL}/sitemap.xml`,
      `${SITE_URL}/advartgen/sitemap.xml`,
    ],
    host: SITE_URL,
  };
}
