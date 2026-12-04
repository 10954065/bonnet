import type { MetadataRoute } from "next";

import { getAllCategories, getCollections, getProductSitemapEntries } from "@/lib/catalog/queries";
import { siteUrl } from "@/lib/env";

/** Public pages only — never account, checkout, cart or admin pages. */
const STATIC_PAGES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/personalise", priority: 0.9, changeFrequency: "weekly" },
  { path: "/shop", priority: 0.9, changeFrequency: "daily" },
  { path: "/shop/new-arrivals", priority: 0.7, changeFrequency: "daily" },
  { path: "/shop/best-sellers", priority: 0.7, changeFrequency: "weekly" },
  { path: "/collections", priority: 0.7, changeFrequency: "weekly" },
  { path: "/our-story", priority: 0.5, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.4, changeFrequency: "yearly" },
  { path: "/shipping", priority: 0.3, changeFrequency: "yearly" },
  { path: "/returns", priority: 0.3, changeFrequency: "yearly" },
  { path: "/privacy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/terms", priority: 0.2, changeFrequency: "yearly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const [products, collections, categories] = await Promise.all([getProductSitemapEntries(), getCollections(), getAllCategories()]);

  return [
    ...STATIC_PAGES.map((page) => ({ url: `${base}${page.path === "/" ? "" : page.path}`, priority: page.priority, changeFrequency: page.changeFrequency })),
    ...products.map((product) => ({ url: `${base}/products/${product.slug}`, lastModified: product.updatedAt, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...collections.map((collection) => ({ url: `${base}/collections/${collection.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...categories.map((category) => ({ url: `${base}/shop/category/${category.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
