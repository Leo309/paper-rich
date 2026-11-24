import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // Nothing is disallowed on purpose: X/Twitter's crawler obeys robots.txt for card images,
    // so blocking /api/ would break the share previews served from /api/og.
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteConfig.url}/sitemap.xml`,
  };
}
