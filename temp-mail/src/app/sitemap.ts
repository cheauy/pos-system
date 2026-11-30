import type { MetadataRoute } from "next";
import { SITE_URL } from "../lib/config.ts";
import { GUIDE_PAGES, INFO_PAGES } from "../lib/site-content.ts";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    {
      url: `${SITE_URL}/`,
      lastModified: "2026-11-30",
      changeFrequency: "daily",
      priority: 1.0,
    },
    ...GUIDE_PAGES.map((guide) => ({
      url: `${SITE_URL}/guides/${guide.slug}`,
      lastModified: "2026-11-30",
      changeFrequency: "weekly" as const,
      priority: 0.9,
    })),
    ...INFO_PAGES.map((page) => ({
      url: `${SITE_URL}/${page.slug}`,
      lastModified: "2026-11-30",
      changeFrequency: "monthly" as const,
      priority: page.section === "about" || page.section === "contact" ? 0.6 : 0.4,
    })),
  ];
}
