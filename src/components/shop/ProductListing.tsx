import Link from "next/link";

import { ProductGrid } from "@/components/products/ProductGrid";
import { buttonClasses } from "@/components/ui/Button";
import { buildListQuery, parseListParams, type RawSearchParams } from "@/lib/catalog/params";
import { listProducts } from "@/lib/catalog/queries";
import type { ProductListParams } from "@/lib/catalog/types";

import { ActiveFilters } from "./ActiveFilters";
import { ListingToolbar } from "./ListingToolbar";

interface ProductListingProps {
  basePath: string;
  base: Pick<ProductListParams, "category" | "collection" | "segment">;
  searchParams: Promise<RawSearchParams>;
}

/** Filterable product listing. Filter state lives in the URL so it is shareable and survives refresh. */
export async function ProductListing({ basePath, base, searchParams }: ProductListingProps) {
  const query = parseListParams(await searchParams);
  const result = await listProducts({ ...base, ...query });
  const nextQuery = buildListQuery({ ...query, page: result.page + 1 });
  const hasMore = result.items.length < result.total;

  return (
    <div>
      {query.q ? (
        <p className="mb-8 font-serif text-2xl italic text-espresso/80">
          {result.total} {result.total === 1 ? "result" : "results"} for “{query.q}”
        </p>
      ) : null}

      <ListingToolbar basePath={basePath} query={query} total={result.total} facets={result.facets} />
      <ActiveFilters basePath={basePath} query={query} />

      {result.items.length > 0 ? (
        <>
          <ProductGrid products={result.items} eagerCount={4} className="mt-10 lg:mt-14" />
          <div className="mt-16 flex flex-col items-center gap-4 lg:mt-24">
            <p className="text-xs uppercase tracking-[0.18em] text-muted">
              Showing {result.items.length} of {result.total}
            </p>
            {hasMore ? (
              <Link href={`${basePath}${nextQuery}`} scroll={false} className={buttonClasses({ variant: "outline" })}>
                Load more
              </Link>
            ) : null}
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center py-24 text-center">
          <p className="font-serif text-3xl italic">Nothing matches just yet.</p>
          <p className="mt-3 max-w-sm text-sm text-muted">Try removing a filter or searching for something else.</p>
          <Link href={basePath} className={buttonClasses({ variant: "outline", className: "mt-8" })}>
            Clear filters
          </Link>
        </div>
      )}
    </div>
  );
}

export function ListingSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading products">
      <div className="flex items-center justify-between border-y border-line py-4">
        <div className="skeleton h-4 w-24" />
        <div className="skeleton h-4 w-40" />
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-5 md:grid-cols-3 lg:mt-14 lg:grid-cols-4 lg:gap-x-6">
        {Array.from({ length: 8 }, (_, index) => (
          <li key={index}>
            <div className="skeleton aspect-[4/5]" />
            <div className="skeleton mt-4 h-4 w-3/4" />
            <div className="skeleton mt-2 h-3 w-1/3" />
          </li>
        ))}
      </ul>
    </div>
  );
}
