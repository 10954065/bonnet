import { Reveal } from "@/components/motion/Reveal";
import type { ProductCardData } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

import { ProductCard } from "./ProductCard";

interface ProductGridProps {
  products: ProductCardData[];
  /** Number of leading cards to load eagerly (above the fold). */
  eagerCount?: number;
  className?: string;
  columns?: 3 | 4;
}

export function ProductGrid({ products, eagerCount = 0, className, columns = 4 }: ProductGridProps) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-x-3 gap-y-12 sm:gap-x-5 md:grid-cols-3 lg:gap-x-6 lg:gap-y-16",
        columns === 4 && "lg:grid-cols-4",
        className,
      )}
    >
      {products.map((product, index) => (
        <li key={product.id} className="relative">
          <Reveal delay={(index % 4) * 0.07} y={20}>
            <ProductCard product={product} eager={index < eagerCount} />
          </Reveal>
        </li>
      ))}
    </ul>
  );
}
