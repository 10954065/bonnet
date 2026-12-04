import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { storeConfig } from "@/config/store";
import type { Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { showSampleData } from "@/lib/env";
import { toPesewas } from "@/lib/money";
import { customizationSelect, publishedCustomization } from "@/lib/customization/server";
import { personalizationFeePesewas } from "@/lib/personalization/pricing";

import type {
  CategoryData,
  CollectionData,
  ColorOption,
  NavCategory,
  PersonalizableProduct,
  ProductCardData,
  ProductDetailData,
  ProductListParams,
  ProductListResult,
} from "./types";

const NEW_ARRIVAL_DAYS = 60;

// ─── Shared selects & mappers ────────────────────────────────────────────────

const cardSelect = {
  id: true,
  slug: true,
  name: true,
  badge: true,
  price: true,
  compareAtPrice: true,
  images: { orderBy: { sortOrder: "asc" }, take: 2, select: { url: true, alt: true } },
  variants: {
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, price: true, compareAtPrice: true, stock: true, color: true, colorHex: true },
  },
} satisfies Prisma.ProductSelect;

type CardRow = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

/** Base visibility rule: published products, with sample data only when enabled. */
function visibleWhere(): Prisma.ProductWhereInput {
  return {
    status: "ACTIVE",
    variants: { some: { isActive: true } },
    ...(showSampleData() ? {} : { isSample: false }),
  };
}

function uniqueColors(variants: { color: string | null; colorHex: string | null }[]): ColorOption[] {
  const seen = new Map<string, ColorOption>();
  for (const variant of variants) {
    if (variant.color && !seen.has(variant.color)) {
      seen.set(variant.color, { name: variant.color, hex: variant.colorHex });
    }
  }
  return [...seen.values()];
}

function toCard(row: CardRow): ProductCardData {
  const basePrice = toPesewas(row.price);
  const prices = row.variants.map((variant) => (variant.price === null ? basePrice : toPesewas(variant.price)));
  const pricePesewas = prices.length > 0 ? Math.min(...prices) : basePrice;
  const compareCandidates = [
    row.compareAtPrice === null ? 0 : toPesewas(row.compareAtPrice),
    ...row.variants.map((variant) => (variant.compareAtPrice === null ? 0 : toPesewas(variant.compareAtPrice))),
  ];
  const compareAt = Math.max(...compareCandidates);
  const purchasable = row.variants.filter((variant) => variant.stock > 0);

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    badge: row.badge,
    pricePesewas,
    compareAtPesewas: compareAt > pricePesewas ? compareAt : null,
    hasPriceRange: new Set(prices).size > 1,
    images: row.images.map((image) => ({ url: image.url, alt: image.alt })),
    colors: uniqueColors(row.variants),
    inStock: purchasable.length > 0,
    quickAddVariantId: row.variants.length === 1 && purchasable.length === 1 ? purchasable[0].id : null,
  };
}

// ─── Navigation ──────────────────────────────────────────────────────────────

export async function getNavigation(): Promise<{
  categories: NavCategory[];
  collections: CollectionData[];
}> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const [categories, collections] = await Promise.all([
    db.category.findMany({
      where: { isActive: true, parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        name: true,
        slug: true,
        children: {
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { name: true, slug: true },
        },
      },
    }),
    getCollections(),
  ]);

  return { categories, collections };
}

// ─── Collections & categories ────────────────────────────────────────────────

const collectionSelect = {
  id: true,
  name: true,
  slug: true,
  tagline: true,
  description: true,
  imageUrl: true,
  seoTitle: true,
  seoDescription: true,
} satisfies Prisma.CollectionSelect;

export async function getCollections(options: { featuredOnly?: boolean } = {}): Promise<CollectionData[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  return db.collection.findMany({
    where: { isActive: true, ...(options.featuredOnly ? { isFeatured: true } : {}) },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: collectionSelect,
  });
}

/** Collections in the order given by `slugs`; falls back to featured collections when empty. */
export async function getCollectionsBySlugs(slugs: string[]): Promise<CollectionData[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  if (slugs.length === 0) return getCollections({ featuredOnly: true });
  const rows = await db.collection.findMany({
    where: { isActive: true, slug: { in: slugs } },
    select: collectionSelect,
  });
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  return slugs.map((slug) => bySlug.get(slug)).filter((row): row is CollectionData => Boolean(row));
}

export async function getCollectionBySlug(slug: string): Promise<CollectionData | null> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  return db.collection.findFirst({ where: { slug, isActive: true }, select: collectionSelect });
}

export async function getCategoryBySlug(slug: string): Promise<CategoryData | null> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const row = await db.category.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      imageUrl: true,
      seoTitle: true,
      seoDescription: true,
      parent: { select: { name: true, slug: true } },
      children: {
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: { name: true, slug: true },
      },
    },
  });
  return row;
}

export async function getAllCategories(): Promise<{ name: string; slug: string; parentSlug: string | null }[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const rows = await db.category.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { name: true, slug: true, parent: { select: { slug: true } } },
  });
  return rows.map((row) => ({ name: row.name, slug: row.slug, parentSlug: row.parent?.slug ?? null }));
}

// ─── Product lists ───────────────────────────────────────────────────────────

/** Products for homepage showcases. */
export async function getShowcaseProducts(
  source: "bestsellers" | "featured" | "newest",
  limit: number,
): Promise<ProductCardData[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const where: Prisma.ProductWhereInput = {
    ...visibleWhere(),
    ...(source === "bestsellers" ? { isBestseller: true } : {}),
    ...(source === "featured" ? { isFeatured: true } : {}),
  };
  let rows = await db.product.findMany({
    where,
    orderBy: [{ createdAt: "desc" }],
    take: limit,
    select: cardSelect,
  });
  // Top up with newest products so the showcase is never sparse.
  if (rows.length < limit && source !== "newest") {
    const extra = await db.product.findMany({
      where: { ...visibleWhere(), id: { notIn: rows.map((row) => row.id) } },
      orderBy: [{ createdAt: "desc" }],
      take: limit - rows.length,
      select: cardSelect,
    });
    rows = [...rows, ...extra];
  }
  return rows.map(toCard);
}

function buildListWhere(params: ProductListParams, includeColorFilter: boolean): Prisma.ProductWhereInput {
  const and: Prisma.ProductWhereInput[] = [visibleWhere()];

  if (params.category) {
    and.push({
      category: { OR: [{ slug: params.category }, { parent: { slug: params.category } }] },
    });
  }
  if (params.collection) {
    and.push({ collections: { some: { slug: params.collection, isActive: true } } });
  }
  if (params.segment === "best-sellers") {
    and.push({ isBestseller: true });
  }
  if (params.segment === "new-arrivals") {
    const since = new Date(Date.now() - NEW_ARRIVAL_DAYS * 24 * 60 * 60 * 1000);
    and.push({ OR: [{ badge: "NEW_ARRIVAL" }, { createdAt: { gte: since } }] });
  }
  const q = params.q?.trim();
  if (q) {
    and.push({
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { shortDescription: { contains: q, mode: "insensitive" } },
        { description: { contains: q, mode: "insensitive" } },
        { tags: { has: q.toLowerCase() } },
        { category: { name: { contains: q, mode: "insensitive" } } },
      ],
    });
  }
  if (params.minPrice !== undefined) and.push({ price: { gte: params.minPrice } });
  if (params.maxPrice !== undefined) and.push({ price: { lte: params.maxPrice } });
  if (params.inStockOnly) and.push({ variants: { some: { isActive: true, stock: { gt: 0 } } } });
  if (includeColorFilter && params.colors && params.colors.length > 0) {
    and.push({ variants: { some: { isActive: true, color: { in: params.colors } } } });
  }
  return { AND: and };
}

function buildOrderBy(params: ProductListParams): Prisma.ProductOrderByWithRelationInput[] {
  switch (params.sort) {
    case "newest":
      return [{ createdAt: "desc" }];
    case "price-asc":
      return [{ price: "asc" }, { createdAt: "desc" }];
    case "price-desc":
      return [{ price: "desc" }, { createdAt: "desc" }];
    case "bestsellers":
      return [{ isBestseller: "desc" }, { createdAt: "desc" }];
    default:
      return [{ isFeatured: "desc" }, { isBestseller: "desc" }, { createdAt: "desc" }];
  }
}

/**
 * Filtered, sorted product listing. Uses cumulative "load more" pagination:
 * page N returns the first N × pageSize products.
 */
export async function listProducts(params: ProductListParams): Promise<ProductListResult> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("minutes");

  const pageSize = storeConfig.catalog.pageSize;
  const page = Math.max(1, Math.min(params.page ?? 1, 50));
  const where = buildListWhere(params, true);
  const facetWhere = buildListWhere(params, false);

  const [rows, total, colorRows, priceAgg] = await Promise.all([
    db.product.findMany({ where, orderBy: buildOrderBy(params), take: page * pageSize, select: cardSelect }),
    db.product.count({ where }),
    db.productVariant.findMany({
      where: { isActive: true, color: { not: null }, product: facetWhere },
      distinct: ["color"],
      orderBy: { color: "asc" },
      select: { color: true, colorHex: true },
    }),
    db.product.aggregate({ where: { AND: [visibleWhere()] }, _min: { price: true }, _max: { price: true } }),
  ]);

  return {
    items: rows.map(toCard),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
    facets: {
      colors: uniqueColors(colorRows),
      priceRange: {
        min: Math.floor(Number(priceAgg._min.price ?? 0)),
        max: Math.ceil(Number(priceAgg._max.price ?? 0)),
      },
    },
  };
}

// ─── Product detail ──────────────────────────────────────────────────────────

export async function getProductBySlug(slug: string): Promise<ProductDetailData | null> {
  "use cache";
  cacheTag(TAGS.catalog, TAGS.product(slug));
  cacheLife("hours");

  const row = await db.product.findFirst({
    where: { slug, ...visibleWhere() },
    include: {
      category: { select: { name: true, slug: true } },
      collections: { where: { isActive: true }, select: { name: true, slug: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      customization: { select: { status: true } },
    },
  });
  if (!row) return null;

  const basePrice = toPesewas(row.price);
  const baseCompare = row.compareAtPrice === null ? null : toPesewas(row.compareAtPrice);
  const maxPerLine = storeConfig.cart.maxQuantityPerLine;

  const variants = row.variants.map((variant) => {
    const price = variant.price === null ? basePrice : toPesewas(variant.price);
    const compare = variant.compareAtPrice === null ? baseCompare : toPesewas(variant.compareAtPrice);
    return {
      id: variant.id,
      sku: variant.sku,
      name: variant.name,
      color: variant.color,
      colorHex: variant.colorHex,
      size: variant.size,
      pricePesewas: price,
      compareAtPesewas: compare !== null && compare > price ? compare : null,
      available: Math.max(0, Math.min(variant.stock, maxPerLine)),
      lowStock: variant.stock > 0 && variant.stock <= storeConfig.catalog.lowStockThreshold,
      imageUrl: variant.imageUrl,
    };
  });

  const minPrice = variants.length > 0 ? Math.min(...variants.map((variant) => variant.pricePesewas)) : basePrice;
  const sizes = [...new Set(variants.map((variant) => variant.size).filter((size): size is string => Boolean(size)))];

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    sku: row.sku,
    shortDescription: row.shortDescription,
    description: row.description,
    details: (row.details ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    careInstructions: row.careInstructions,
    badge: row.badge,
    category: row.category,
    collections: row.collections,
    pricePesewas: minPrice,
    compareAtPesewas: baseCompare !== null && baseCompare > minPrice ? baseCompare : null,
    images: row.images.map((image) => ({ url: image.url, alt: image.alt })),
    variants,
    colors: uniqueColors(row.variants),
    sizes,
    tags: row.tags,
    seoTitle: row.seoTitle,
    seoDescription: row.seoDescription,
    updatedAt: row.updatedAt.toISOString(),
    personalization: row.isPersonalizable
      ? { feePesewas: personalizationFeePesewas(row), hasStudio: row.customization?.status === "PUBLISHED" }
      : null,
  };
}

export async function getRelatedProducts(
  productId: string,
  categorySlug: string | null,
  collectionSlugs: string[],
  limit = 4,
): Promise<ProductCardData[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const related = await db.product.findMany({
    where: {
      ...visibleWhere(),
      id: { not: productId },
      OR: [
        ...(categorySlug ? [{ category: { slug: categorySlug } }] : []),
        ...(collectionSlugs.length > 0 ? [{ collections: { some: { slug: { in: collectionSlugs } } } }] : []),
      ],
    },
    orderBy: [{ isBestseller: "desc" }, { createdAt: "desc" }],
    take: limit,
    select: cardSelect,
  });
  if (related.length >= limit) return related.map(toCard);

  const fill = await db.product.findMany({
    where: { ...visibleWhere(), id: { notIn: [productId, ...related.map((row) => row.id)] } },
    orderBy: [{ isBestseller: "desc" }, { createdAt: "desc" }],
    take: limit - related.length,
    select: cardSelect,
  });
  return [...related, ...fill].map(toCard);
}

/** Product cards for a list of slugs, preserving order (used by recently viewed). */
export async function getProductCardsBySlugs(slugs: string[], limit: number = storeConfig.catalog.recentlyViewedLimit): Promise<ProductCardData[]> {
  const unique = [...new Set(slugs)].slice(0, limit);
  if (unique.length === 0) return [];
  const rows = await db.product.findMany({
    where: { ...visibleWhere(), slug: { in: unique } },
    select: cardSelect,
  });
  const bySlug = new Map(rows.map((row) => [row.slug, toCard(row)]));
  return unique.map((slug) => bySlug.get(slug)).filter((card): card is ProductCardData => Boolean(card));
}

/** All visible product slugs + update times (sitemap). */
export async function getProductSitemapEntries(): Promise<{ slug: string; updatedAt: Date }[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  return db.product.findMany({ where: visibleWhere(), select: { slug: true, updatedAt: true } });
}

/** Cards for a visitor's wishlist, in the order given (ids come from the visitor's browser or account). */
export async function getProductCardsByIds(ids: string[], limit = 60): Promise<ProductCardData[]> {
  const unique = [...new Set(ids)].slice(0, limit);
  if (unique.length === 0) return [];
  const rows = await db.product.findMany({
    where: { ...visibleWhere(), id: { in: unique } },
    select: cardSelect,
  });
  const byId = new Map(rows.map((row) => [row.id, toCard(row)]));
  return unique.map((id) => byId.get(id)).filter((card): card is ProductCardData => Boolean(card));
}

/** Bonnets available in the personalisation studio, with their satin colours. */
export async function getPersonalizableProducts(): Promise<PersonalizableProduct[]> {
  "use cache";
  cacheTag(TAGS.catalog);
  cacheLife("hours");

  const rows = await db.product.findMany({
    where: { ...visibleWhere(), isPersonalizable: true },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
    take: 12,
    include: {
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true, alt: true } },
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
      customization: { select: customizationSelect },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    studio: publishedCustomization(row.customization),
    slug: row.slug,
    name: row.name,
    shortDescription: row.shortDescription,
    imageUrl: row.images[0]?.url ?? null,
    imageAlt: row.images[0]?.alt ?? row.name,
    feePesewas: personalizationFeePesewas(row),
    variants: row.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      color: variant.color,
      colorHex: variant.colorHex,
      pricePesewas: variant.price === null ? toPesewas(row.price) : toPesewas(variant.price),
      available: Math.max(0, Math.min(variant.stock, storeConfig.personalization.maxQuantityPerDesign)),
      lowStock: variant.stock > 0 && variant.stock <= storeConfig.catalog.lowStockThreshold,
    })),
  }));
}
