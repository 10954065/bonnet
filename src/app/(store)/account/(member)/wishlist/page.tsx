import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountSkeleton } from "@/components/account/AuthShell";
import { ProductGrid } from "@/components/products/ProductGrid";
import { ButtonLink } from "@/components/ui/Button";
import { requireUser } from "@/lib/auth/guards";
import { getProductCardsBySlugs } from "@/lib/catalog/queries";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Wishlist" };

const WISHLIST_LIMIT = 60;

async function Wishlist() {
  const user = await requireUser("/account/wishlist");
  const items = await db.wishlistItem.findMany({
    where: { wishlist: { userId: user.id } },
    orderBy: { createdAt: "desc" },
    take: WISHLIST_LIMIT,
    select: { product: { select: { slug: true } } },
  });
  const products = await getProductCardsBySlugs(
    items.map((item) => item.product.slug),
    WISHLIST_LIMIT,
  );

  if (products.length === 0) {
    return (
      <div className="border border-line px-6 py-14 text-center">
        <p className="font-serif text-2xl italic">Your wishlist is waiting.</p>
        <p className="mt-3 text-sm text-muted">Tap the heart on any piece to keep it here.</p>
        <ButtonLink href="/shop" variant="outline" className="mt-8">
          Discover the collection
        </ButtonLink>
      </div>
    );
  }
  return <ProductGrid products={products} columns={3} />;
}

export default function WishlistPage() {
  return (
    <div>
      <h1 className="mb-8 font-serif text-5xl font-light">Wishlist</h1>
      <Suspense fallback={<AccountSkeleton />}>
        <Wishlist />
      </Suspense>
    </div>
  );
}
