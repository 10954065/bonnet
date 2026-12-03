import { X } from "lucide-react";
import Link from "next/link";

import { buildListQuery } from "@/lib/catalog/params";
import type { ProductListParams } from "@/lib/catalog/types";

type Query = Omit<ProductListParams, "category" | "collection" | "segment">;

/** Removable chips for each applied filter. Plain links — they work without JavaScript. */
export function ActiveFilters({ basePath, query }: { basePath: string; query: Query }) {
  const chips: { label: string; href: string }[] = [];
  const without = (next: Query) => `${basePath}${buildListQuery({ ...next, page: undefined })}`;

  for (const color of query.colors ?? []) {
    chips.push({ label: color, href: without({ ...query, colors: query.colors?.filter((value) => value !== color) }) });
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const label = `GH₵${query.minPrice ?? 0} – ${query.maxPrice !== undefined ? `GH₵${query.maxPrice}` : "any"}`;
    chips.push({ label, href: without({ ...query, minPrice: undefined, maxPrice: undefined }) });
  }
  if (query.inStockOnly) chips.push({ label: "In stock", href: without({ ...query, inStockOnly: undefined }) });
  if (query.q) chips.push({ label: `“${query.q}”`, href: without({ ...query, q: undefined }) });

  if (chips.length === 0) return null;
  return (
    <ul className="mt-5 flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((chip) => (
        <li key={chip.label}>
          <Link
            href={chip.href}
            scroll={false}
            className="flex h-9 items-center gap-2 border border-espresso/20 px-3.5 text-xs transition-colors hover:border-espresso"
          >
            {chip.label}
            <X size={12} strokeWidth={1.5} aria-label="Remove filter" />
          </Link>
        </li>
      ))}
      <li>
        <Link href={basePath} scroll={false} className="eyebrow link-underline ml-2 text-[0.625rem]">
          Clear all
        </Link>
      </li>
    </ul>
  );
}
