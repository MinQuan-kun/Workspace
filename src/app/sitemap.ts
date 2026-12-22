import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = getSiteUrl();
  const lastModified = new Date();

  return [
    {
      url: siteUrl,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${siteUrl}/en/3d`,
      lastModified,
      changeFrequency: "weekly",
      priority: 1.0,
      alternates: {
        languages: {
          en: `${siteUrl}/en/3d`,
          vi: `${siteUrl}/vi/3d`,
        },
      },
    },
    {
      url: `${siteUrl}/vi/3d`,
      lastModified,
      changeFrequency: "weekly",
      priority: 0.95,
      alternates: {
        languages: {
          en: `${siteUrl}/en/3d`,
          vi: `${siteUrl}/vi/3d`,
        },
      },
    },
  ];
}
