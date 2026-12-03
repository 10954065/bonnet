import type { Metadata } from "next";
import { Suspense } from "react";

import { ListingSkeleton, ProductListing } from "@/components/shop/ProductListing";
import { ShopShell } from "@/components/shop/ShopShell";
import type { RawSearchParams } from "@/lib/catalog/params";

export const metadata: Metadata = {
  title: "New Arrivals",
  description: "The newest pieces for your hair and beauty rituals.",
  alternates: { canonical: "/shop/new-arrivals" },
};

export default function NewArrivalsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return (
    <ShopShell eyebrow="Just in" title="New arrivals" activeHref="/shop/new-arrivals">
      <Suspense fallback={<ListingSkeleton />}>
        <ProductListing basePath="/shop/new-arrivals" base={{ segment: "new-arrivals" }} searchParams={searchParams} />
      </Suspense>
    </ShopShell>
  );
}
