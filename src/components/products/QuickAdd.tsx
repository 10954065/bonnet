"use client";

import { Plus } from "lucide-react";
import Link from "next/link";

import { useStorefront } from "@/components/cart/StorefrontProvider";
import type { ProductCardData } from "@/lib/catalog/types";

/**
 * Quick add for product cards. Single-option products go straight to the bag;
 * products with choices link to the product page so the customer can select.
 * Desktop: revealed on hover/focus. Touch: a compact "+" control.
 */
export function QuickAdd({ product }: { product: ProductCardData }) {
  const { addItem, pending } = useStorefront();
  if (!product.inStock) return null;

  const label = product.quickAddVariantId ? "Quick add" : "Choose options";
  const desktopClass =
    "eyebrow absolute inset-x-3 bottom-3 z-10 hidden h-11 items-center justify-center bg-ivory/95 text-[0.625rem] text-espresso opacity-0 backdrop-blur transition-all duration-500 ease-luxe hover:bg-espresso hover:text-cream focus-visible:opacity-100 group-hover:translate-y-0 group-hover:opacity-100 lg:flex lg:translate-y-2";
  const touchClass =
    "absolute bottom-3 right-3 z-10 flex size-10 items-center justify-center rounded-full bg-ivory/95 text-espresso shadow-sm lg:hidden";

  if (!product.quickAddVariantId) {
    return (
      <>
        <Link href={`/products/${product.slug}`} className={desktopClass}>
          {label}
        </Link>
        <Link href={`/products/${product.slug}`} aria-label={`Choose options for ${product.name}`} className={touchClass}>
          <Plus size={17} strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </>
    );
  }

  const variantId = product.quickAddVariantId;
  const add = () => void addItem(variantId, 1);
  return (
    <>
      <button type="button" onClick={add} disabled={pending} className={desktopClass} aria-label={`Quick add ${product.name} to bag`}>
        {label}
      </button>
      <button type="button" onClick={add} disabled={pending} aria-label={`Add ${product.name} to bag`} className={touchClass}>
        <Plus size={17} strokeWidth={1.5} aria-hidden="true" />
      </button>
    </>
  );
}
