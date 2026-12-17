import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/dashboard", "/ar/dashboard", "/admin", "/ar/admin", "/editorial", "/ar/editorial", "/account", "/ar/account", "/api/", "/auth/", "/ingest/", "/sign-in", "/ar/sign-in"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
