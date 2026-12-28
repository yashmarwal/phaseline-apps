import type { MetadataRoute } from "next";

const base = process.env.APP_URL ?? "http://localhost:3000";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/gym", "/gym/signup", "/gym/login", "/gym/privacy", "/gym/terms", "/gym/refunds", "/gym/contact"].map((p) => ({ url: `${base}${p === "/" ? "" : p}` }));
}
