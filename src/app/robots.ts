import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin", "/account", "/checkout", "/cart", "/api/", "/order-confirmation", "/order-lookup", "/wishlist", "/offline", "/newsletter/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
