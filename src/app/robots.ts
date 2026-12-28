import type { MetadataRoute } from "next";

const base = process.env.APP_URL ?? "http://localhost:3000";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/gym/app/", "/api/", "/gym/reset/", "/gym/restore"] }],
    sitemap: `${base}/sitemap.xml`,
  };
}
