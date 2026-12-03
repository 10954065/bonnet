"use client";

import { useEffect, useState } from "react";

import { ProductCard } from "@/components/products/ProductCard";
import type { ProductCardData } from "@/lib/catalog/types";
import { fetchRecentlyViewed } from "@/lib/wishlist/actions";

const STORAGE_KEY = "aura:recently-viewed";
const LIMIT = 8;

function readSlugs(): string[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string").slice(0, LIMIT) : [];
  } catch {
    return [];
  }
}

/** Records the current product and shows the visitor's other recently viewed pieces (stored on this device only). */
export function RecentlyViewed({ currentSlug }: { currentSlug: string }) {
  const [products, setProducts] = useState<ProductCardData[]>([]);

  useEffect(() => {
    const previous = readSlugs().filter((slug) => slug !== currentSlug);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify([currentSlug, ...previous].slice(0, LIMIT)));
    } catch {
      // Storage can be unavailable (private mode); the feature simply stays hidden.
    }
    if (previous.length === 0) return;
    let active = true;
    fetchRecentlyViewed(previous.slice(0, 4))
      .then((cards) => {
        if (active) setProducts(cards);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [currentSlug]);

  if (products.length === 0) return null;

  return (
    <section aria-labelledby="recently-viewed-heading" className="container-luxe pb-24 lg:pb-32">
      <h2 id="recently-viewed-heading" className="font-serif text-title font-light">
        Recently viewed
      </h2>
      <ul className="mt-10 grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-5 md:grid-cols-4 lg:gap-x-6">
        {products.map((product) => (
          <li key={product.id} className="relative">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
