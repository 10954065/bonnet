import type { StudioCustomization } from "@/lib/customization/settings";
import type { ProductBadge } from "@/generated/prisma/enums";

/** Serializable shapes returned by catalogue queries (safe for `use cache` and client props). */

export interface ImageData {
  url: string;
  alt: string;
}

export interface ColorOption {
  name: string;
  hex: string | null;
}

export interface ProductCardData {
  id: string;
  slug: string;
  name: string;
  badge: ProductBadge | null;
  /** Lowest active variant price, in pesewas. */
  pricePesewas: number;
  /** Compare-at price in pesewas when it is higher than the price. */
  compareAtPesewas: number | null;
  hasPriceRange: boolean;
  images: ImageData[];
  colors: ColorOption[];
  inStock: boolean;
  /** Set when the product has exactly one purchasable variant, enabling one-tap add. */
  quickAddVariantId: string | null;
}

export interface VariantData {
  id: string;
  sku: string;
  name: string;
  color: string | null;
  colorHex: string | null;
  size: string | null;
  pricePesewas: number;
  compareAtPesewas: number | null;
  /** Purchasable quantity, capped at the per-line maximum. Never the raw stock figure. */
  available: number;
  lowStock: boolean;
  imageUrl: string | null;
}

export interface ProductDetailData {
  id: string;
  slug: string;
  name: string;
  sku: string;
  shortDescription: string | null;
  description: string;
  details: string[];
  careInstructions: string | null;
  badge: ProductBadge | null;
  category: { name: string; slug: string } | null;
  collections: { name: string; slug: string }[];
  pricePesewas: number;
  compareAtPesewas: number | null;
  images: ImageData[];
  variants: VariantData[];
  colors: ColorOption[];
  sizes: string[];
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
  updatedAt: string;
  /** Present when the piece can be personalised in the studio. */
  /** hasStudio: the bonnet has a published 3D customisation studio. */
  personalization: { feePesewas: number; hasStudio: boolean } | null;
}

export interface NavCategory {
  name: string;
  slug: string;
  children: { name: string; slug: string }[];
}

export interface CollectionData {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  description: string | null;
  imageUrl: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
}

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  parent: { name: string; slug: string } | null;
  children: { name: string; slug: string }[];
  seoTitle: string | null;
  seoDescription: string | null;
}

export const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "bestsellers", label: "Best sellers" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

export type SortKey = (typeof SORT_OPTIONS)[number]["value"];

export interface ProductListParams {
  category?: string;
  collection?: string;
  q?: string;
  sort?: SortKey;
  /** GHS, inclusive. */
  minPrice?: number;
  maxPrice?: number;
  colors?: string[];
  inStockOnly?: boolean;
  segment?: "new-arrivals" | "best-sellers";
  page?: number;
}

export interface ProductListResult {
  items: ProductCardData[];
  total: number;
  page: number;
  pageCount: number;
  facets: {
    colors: ColorOption[];
    priceRange: { min: number; max: number };
  };
}

/** A bonnet offered in the personalisation studio. Prices in pesewas; fee is added per piece. */
export interface PersonalizableProduct {
  id: string;
  /** The published 3D studio for this bonnet; null shows the illustrated preview instead. */
  studio: StudioCustomization | null;
  slug: string;
  name: string;
  shortDescription: string | null;
  imageUrl: string | null;
  imageAlt: string;
  feePesewas: number;
  variants: Pick<VariantData, "id" | "name" | "color" | "colorHex" | "pricePesewas" | "available" | "lowStock">[];
}
