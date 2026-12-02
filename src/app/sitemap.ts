import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { PLACES } from "@/lib/home-prices";

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, changeFrequency: "monthly" | "yearly", priority: number) => ({
    url: `${siteConfig.url}${path}`,
    changeFrequency,
    priority,
  });
  return [
    page("", "monthly", 1),
    page("/home-prices", "monthly", 0.8),
    // Home price data refreshes quarterly.
    ...PLACES.map((p) => page(`/home-prices/${p.slug}`, "monthly", 0.6)),
    page("/methodology", "yearly", 0.4),
    page("/privacy", "yearly", 0.3),
    page("/terms", "yearly", 0.3),
  ];
}
