import type { Metadata } from "next";
import { Suspense } from "react";

import { ListingSkeleton, ProductListing } from "@/components/shop/ProductListing";
import { ShopShell } from "@/components/shop/ShopShell";
import type { RawSearchParams } from "@/lib/catalog/params";

export const metadata: Metadata = {
  title: "Best Sellers",
  description: "The pieces our customers return to again and again.",
  alternates: { canonical: "/shop/best-sellers" },
};

export default function BestSellersPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <ShopShell eyebrow="Most loved" title="Best sellers" activeHref="/shop/best-sellers">
      <Suspense fallback={<ListingSkeleton />}>
        <ProductListing basePath="/shop/best-sellers" base={{ segment: "best-sellers" }} searchParams={searchParams} />
      </Suspense>
    </ShopShell>
  );
}
