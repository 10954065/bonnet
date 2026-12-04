"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";

import { QuantityStepper } from "@/components/cart/QuantityStepper";
import { useStorefront } from "@/components/cart/StorefrontProvider";
import { EASE_LUXE } from "@/components/motion/Reveal";
import { Price } from "@/components/products/Price";
import { WishlistButton } from "@/components/products/WishlistButton";
import { Button, ButtonLink } from "@/components/ui/Button";
import type { ProductDetailData, VariantData } from "@/lib/catalog/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

interface ProductPurchaseProps {
  product: ProductDetailData;
}

function firstPurchasable(variants: VariantData[]): VariantData | undefined {
  return variants.find((variant) => variant.available > 0) ?? variants[0];
}

/**
 * Variant selection and purchase. Selection is validated again on the server
 * when adding to the bag — the client only offers what is in stock.
 */
export function ProductPurchase({ product }: ProductPurchaseProps) {
  const router = useRouter();
  const { addItem, pending } = useStorefront();
  const initial = firstPurchasable(product.variants);
  const [color, setColor] = useState<string | null>(initial?.color ?? null);
  const [size, setSize] = useState<string | null>(initial?.size ?? null);
  const [variantId, setVariantId] = useState<string | null>(initial?.id ?? null);
  const [quantity, setQuantity] = useState(1);
  const [showSticky, setShowSticky] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);

  const usesOptions = product.colors.length > 0 || product.sizes.length > 0;

  const selected = useMemo<VariantData | undefined>(() => {
    if (!usesOptions) return product.variants.find((variant) => variant.id === variantId);
    return product.variants.find(
      (variant) =>
        (product.colors.length === 0 || variant.color === color) && (product.sizes.length === 0 || variant.size === size),
    );
  }, [usesOptions, product, color, size, variantId]);

  const available = selected?.available ?? 0;
  const soldOut = !selected || available <= 0;
  const clampedQuantity = Math.min(Math.max(quantity, 1), Math.max(available, 1));

  // Show a compact purchase bar on mobile once the main buttons scroll out of view.
  useEffect(() => {
    const node = actionsRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setShowSticky(!entry.isIntersecting && entry.boundingClientRect.top < 0), {
      threshold: 0,
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const colorAvailable = (name: string) => product.variants.some((variant) => variant.color === name && variant.available > 0);
  const sizeAvailable = (name: string) =>
    product.variants.some(
      (variant) => variant.size === name && (product.colors.length === 0 || variant.color === color) && variant.available > 0,
    );

  const add = async (buyNow: boolean) => {
    if (!selected || soldOut) return;
    const result = await addItem(selected.id, clampedQuantity, { openDrawer: !buyNow });
    if (result.ok && buyNow) router.push("/checkout");
  };

  const stockLabel = soldOut
    ? "Sold out"
    : selected?.lowStock
      ? `Only ${available} left`
      : "In stock — ready to dispatch";

  return (
    <div>
      <Price
        pesewas={selected?.pricePesewas ?? product.pricePesewas}
        compareAtPesewas={selected?.compareAtPesewas ?? product.compareAtPesewas}
        compact={false}
        className="text-lg"
      />

      {product.colors.length > 0 ? (
        <fieldset className="mt-8">
          <legend className="eyebrow mb-3">
            Colour <span className="ml-2 font-normal normal-case tracking-normal text-muted">{color}</span>
          </legend>
          <div className="flex flex-wrap gap-2.5">
            {product.colors.map((option) => {
              const isSelected = option.name === color;
              const inStock = colorAvailable(option.name);
              return (
                <button
                  key={option.name}
                  type="button"
                  onClick={() => {
                    setColor(option.name);
                    setQuantity(1);
                    if (product.sizes.length > 0 && !product.variants.some((v) => v.color === option.name && v.size === size && v.available > 0)) {
                      const fallback = product.variants.find((v) => v.color === option.name && v.available > 0);
                      if (fallback) setSize(fallback.size);
                    }
                  }}
                  aria-pressed={isSelected}
                  aria-label={`${option.name}${inStock ? "" : " (sold out)"}`}
                  title={option.name}
                  className={cn(
                    "relative size-10 rounded-full border border-espresso/15 transition-shadow duration-300",
                    isSelected ? "ring-1 ring-espresso ring-offset-[3px] ring-offset-ivory" : "hover:ring-1 hover:ring-espresso/30 hover:ring-offset-[3px] hover:ring-offset-ivory",
                    !inStock && "opacity-40",
                  )}
                  style={{ backgroundColor: option.hex ?? "transparent" }}
                >
                  {!inStock ? (
                    <span aria-hidden="true" className="absolute left-1/2 top-1/2 h-px w-[130%] -translate-x-1/2 -translate-y-1/2 -rotate-45 bg-espresso/60" />
                  ) : null}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {product.sizes.length > 0 ? (
        <fieldset className="mt-7">
          <legend className="eyebrow mb-3">Size</legend>
          <div className="flex flex-wrap gap-2">
            {product.sizes.map((option) => {
              const isSelected = option === size;
              const inStock = sizeAvailable(option);
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setSize(option);
                    setQuantity(1);
                  }}
                  aria-pressed={isSelected}
                  className={cn(
                    "h-11 min-w-16 border px-4 text-sm transition-colors",
                    isSelected ? "border-espresso bg-espresso text-cream" : "border-espresso/25 hover:border-espresso",
                    !inStock && "text-muted line-through decoration-espresso/40",
                  )}
                >
                  {option}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {!usesOptions && product.variants.length > 1 ? (
        <fieldset className="mt-7">
          <legend className="eyebrow mb-3">Option</legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map((variant) => (
              <button
                key={variant.id}
                type="button"
                onClick={() => setVariantId(variant.id)}
                aria-pressed={variant.id === variantId}
                className={cn(
                  "h-11 border px-4 text-sm",
                  variant.id === variantId ? "border-espresso bg-espresso text-cream" : "border-espresso/25",
                  variant.available <= 0 && "text-muted line-through",
                )}
              >
                {variant.name}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      <p className={cn("mt-7 flex items-center gap-2.5 text-sm", soldOut ? "text-danger" : "text-espresso/80")} role="status">
        <span aria-hidden="true" className={cn("size-1.5 rounded-full", soldOut ? "bg-danger" : selected?.lowStock ? "bg-gold-deep" : "bg-success")} />
        {stockLabel}
      </p>

      <div ref={actionsRef} className="mt-6 space-y-3">
        <div className="flex gap-3">
          <QuantityStepper
            label="Quantity"
            value={clampedQuantity}
            max={Math.max(available, 1)}
            disabled={soldOut || pending}
            onChange={setQuantity}
          />
          <Button size="md" className="flex-1" disabled={soldOut || pending} onClick={() => void add(false)} data-testid="add-to-cart">
            {soldOut ? "Sold out" : pending ? "Adding…" : "Add to bag"}
          </Button>
          <WishlistButton productId={product.id} productName={product.name} variant="inline" />
        </div>
        {!soldOut ? (
          <Button variant="outline" className="w-full" disabled={pending} onClick={() => void add(true)}>
            Buy now
          </Button>
        ) : null}
        {product.personalization ? (
          <ButtonLink
            href={`/personalise?product=${encodeURIComponent(product.slug)}${selected ? `&colour=${encodeURIComponent(selected.id)}` : ""}`}
            variant="link"
            className="w-full justify-center pt-2"
            data-testid="personalise-cta"
          >
            {product.personalization.hasStudio
              ? "Customise your bonnet in 3D"
              : `Personalise with a name${product.personalization.feePesewas > 0 ? ` — +${formatMoney(product.personalization.feePesewas)}` : ""}`}
          </ButtonLink>
        ) : null}
      </div>

      <AnimatePresence>
        {showSticky && !soldOut ? (
          <motion.div
            key="sticky-buy"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.5, ease: EASE_LUXE }}
            className="fixed inset-x-0 bottom-0 z-[45] border-t border-line bg-ivory/95 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-3 backdrop-blur lg:hidden"
          >
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-lg leading-tight">{product.name}</p>
                <p className="truncate text-xs text-muted">{selected?.name}</p>
              </div>
              <Button size="md" disabled={pending} onClick={() => void add(false)}>
                Add to bag
              </Button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
