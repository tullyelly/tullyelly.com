import type { MetadataRoute } from "next";

import { SHARE_ORIGIN as baseUrl } from "@/lib/share/production";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
      },
    ],
    host: baseUrl,
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
