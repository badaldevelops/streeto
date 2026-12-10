import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: "https://qtoo.in/", changeFrequency: "daily", priority: 1 },
    { url: "https://qtoo.in/support", changeFrequency: "monthly", priority: 0.6 },
    { url: "https://qtoo.in/privacy", changeFrequency: "yearly", priority: 0.3 },
    { url: "https://qtoo.in/terms", changeFrequency: "yearly", priority: 0.3 },
    { url: "https://qtoo.in/refunds", changeFrequency: "yearly", priority: 0.3 },
  ];
}
