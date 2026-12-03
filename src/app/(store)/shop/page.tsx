import type { Metadata } from "next";
import { Suspense } from "react";

import { ListingSkeleton, ProductListing } from "@/components/shop/ProductListing";
import { ShopShell } from "@/components/shop/ShopShell";
import type { RawSearchParams } from "@/lib/catalog/params";

export const metadata: Metadata = {
  title: "Shop All",
  description: "Satin bonnets, silk essentials, scrunchies and hair accessories — the full collection.",
  alternates: { canonical: "/shop" },
};

export default function ShopPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <ShopShell eyebrow="The collection" title="Shop all" activeHref="/shop">
      <Suspense fallback={<ListingSkeleton />}>
        <ProductListing basePath="/shop" base={{}} searchParams={searchParams} />
      </Suspense>
    </ShopShell>
  );
}
