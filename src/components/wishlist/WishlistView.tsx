"use client";

import { useEffect, useState } from "react";

import { useStorefront } from "@/components/cart/StorefrontProvider";
import { ProductGrid } from "@/components/products/ProductGrid";
import { ButtonLink } from "@/components/ui/Button";
import type { ProductCardData } from "@/lib/catalog/types";
import { fetchWishlistCards } from "@/lib/wishlist/actions";

/** Works the same for guests (browser-saved) and signed-in customers (account-saved). */
export function WishlistView() {
  const { wishlist, ready, user } = useStorefront();
  const [cards, setCards] = useState<ProductCardData[] | null>(null);
  const key = [...wishlist].sort().join(",");

  useEffect(() => {
    if (!ready) return;
    let active = true;
    const ids = key ? key.split(",") : [];
    fetchWishlistCards(ids)
      .then((result) => {
        if (active) setCards(result);
      })
      .catch(() => {
        if (active) setCards([]);
      });
    return () => {
      active = false;
    };
  }, [ready, key]);

  if (cards === null) {
    return (
      <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((index) => (
          <div key={index} className="skeleton aspect-[4/5]" />
        ))}
      </div>
    );
  }

  // Keep the grid in sync when a heart is tapped on this page.
  const visible = cards.filter((card) => wishlist.has(card.id));

  if (visible.length === 0) {
    return (
      <div className="border border-line px-6 py-16 text-center">
        <p className="font-serif text-3xl italic">Your wishlist is waiting.</p>
        <p className="mt-3 text-sm text-muted">Tap the heart on any piece to keep it here — no account needed.</p>
        <ButtonLink href="/shop" variant="outline" className="mt-8">
          Discover the collection
        </ButtonLink>
      </div>
    );
  }

  return (
    <div>
      <ProductGrid products={visible} columns={3} />
      {!user ? (
        <p className="mt-12 text-center text-xs text-muted">Saved on this device. Pieces you save will still be here next time you visit.</p>
      ) : null}
    </div>
  );
}
