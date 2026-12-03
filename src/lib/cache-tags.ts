/** Cache tags shared by cached queries (`cacheTag`) and mutations (`updateTag` / `revalidateTag`). */
export const TAGS = {
  catalog: "catalog",
  content: "content",
  settings: "settings",
  delivery: "delivery",
  product: (slug: string) => `product:${slug}`,
} as const;
