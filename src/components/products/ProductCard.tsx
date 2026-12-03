import Image from "next/image";
import Link from "next/link";

import type { ProductCardData } from "@/lib/catalog/types";
import { enumLabel } from "@/lib/utils";

import { Price } from "./Price";
import { QuickAdd } from "./QuickAdd";
import { WishlistButton } from "./WishlistButton";

interface ProductCardProps {
  product: ProductCardData;
  /** Above-the-fold cards load eagerly. */
  eager?: boolean;
  sizes?: string;
}

const MAX_SWATCHES = 5;

/** Editorial product card: hover reveals the second image; restrained typography. */
export function ProductCard({
  product,
  eager = false,
  sizes = "(min-width: 1024px) 24vw, (min-width: 768px) 32vw, 48vw",
}: ProductCardProps) {
  const [primary, secondary] = product.images;
  const href = `/products/${product.slug}`;

  return (
    <article className="group relative flex flex-col">
      <div className="relative aspect-[4/5] overflow-hidden bg-sand">
        <Link href={href} tabIndex={-1} aria-hidden="true" className="absolute inset-0">
          {primary ? (
            <Image
              src={primary.url}
              alt=""
              fill
              sizes={sizes}
              loading={eager ? "eager" : "lazy"}
              className="object-cover transition-transform duration-[1.4s] ease-luxe group-hover:scale-[1.035]"
            />
          ) : null}
          {secondary ? (
            <Image
              src={secondary.url}
              alt=""
              fill
              sizes={sizes}
              className="object-cover opacity-0 transition-opacity duration-700 ease-luxe group-hover:opacity-100"
            />
          ) : null}
        </Link>

        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {product.badge ? (
            <span className="eyebrow bg-ivory/95 px-2.5 py-1.5 text-[0.575rem] tracking-[0.2em] text-espresso">
              {enumLabel(product.badge)}
            </span>
          ) : null}
          {!product.inStock ? (
            <span className="eyebrow bg-espresso/90 px-2.5 py-1.5 text-[0.575rem] tracking-[0.2em] text-cream">Sold out</span>
          ) : null}
        </div>

        <WishlistButton productId={product.id} productName={product.name} className="absolute right-3 top-3" />
        <QuickAdd product={product} />
      </div>

      <div className="mt-4 flex flex-1 flex-col gap-1.5 lg:mt-5">
        <h3 className="font-serif text-[1.15rem] leading-snug lg:text-[1.3rem]">
          <Link href={href} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {product.name}
          </Link>
        </h3>
        <Price
          pesewas={product.pricePesewas}
          compareAtPesewas={product.compareAtPesewas}
          from={product.hasPriceRange}
          className="text-sm"
        />
        {product.colors.length > 1 ? (
          <ul className="mt-1.5 flex items-center gap-1.5" aria-label={`${product.colors.length} colours`}>
            {product.colors.slice(0, MAX_SWATCHES).map((color) => (
              <li
                key={color.name}
                title={color.name}
                className="size-3 rounded-full border border-espresso/15"
                style={{ backgroundColor: color.hex ?? "transparent" }}
              >
                <span className="sr-only">{color.name}</span>
              </li>
            ))}
            {product.colors.length > MAX_SWATCHES ? (
              <li className="text-[0.7rem] text-muted">+{product.colors.length - MAX_SWATCHES}</li>
            ) : null}
          </ul>
        ) : null}
      </div>
    </article>
  );
}
