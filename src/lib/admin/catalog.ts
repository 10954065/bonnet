import "server-only";

import type { ProductFormValues } from "@/components/admin/ProductForm";
import { db } from "@/lib/db";

/** Categories for selects, children labelled with their parent ("Bonnets › Satin Bonnets"). */
export async function getCategoryOptions(): Promise<{ id: string; label: string }[]> {
  const rows = await db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, parent: { select: { name: true } } } });
  return rows.map((row) => ({ id: row.id, label: row.parent ? `${row.parent.name} › ${row.name}` : row.name }));
}

export async function getCollectionOptions(): Promise<{ id: string; name: string }[]> {
  return db.collection.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } });
}

export const EMPTY_PRODUCT: ProductFormValues = {
  name: "",
  slug: "",
  sku: "",
  shortDescription: "",
  description: "",
  details: "",
  careInstructions: "",
  price: "",
  compareAtPrice: "",
  status: "DRAFT",
  badge: "",
  categoryId: "",
  collectionIds: [],
  isFeatured: false,
  isBestseller: false,
  isPersonalizable: false,
  personalizationFee: "",
  tags: "",
  seoTitle: "",
  seoDescription: "",
  variants: [{ name: "Default", sku: "", color: "", colorHex: "", size: "", price: "", stock: "0", isActive: true }],
  images: [],
};

const decimal = (value: { toString(): string } | null) => (value === null ? "" : Number(value.toString()).toString());

export async function getProductFormValues(id: string): Promise<ProductFormValues | null> {
  const product = await db.product.findUnique({
    where: { id },
    include: {
      collections: { select: { id: true } },
      images: { orderBy: { sortOrder: "asc" } },
      variants: { orderBy: { sortOrder: "asc" } },
    },
  });
  if (!product) return null;
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    shortDescription: product.shortDescription ?? "",
    description: product.description,
    details: product.details ?? "",
    careInstructions: product.careInstructions ?? "",
    price: decimal(product.price),
    compareAtPrice: decimal(product.compareAtPrice),
    status: product.status,
    badge: product.badge ?? "",
    categoryId: product.categoryId ?? "",
    collectionIds: product.collections.map((collection) => collection.id),
    isFeatured: product.isFeatured,
    isBestseller: product.isBestseller,
    isPersonalizable: product.isPersonalizable,
    personalizationFee: decimal(product.personalizationFee),
    tags: product.tags.join(", "),
    seoTitle: product.seoTitle ?? "",
    seoDescription: product.seoDescription ?? "",
    variants: product.variants.map((variant) => ({
      id: variant.id,
      name: variant.name,
      sku: variant.sku,
      color: variant.color ?? "",
      colorHex: variant.colorHex ?? "",
      size: variant.size ?? "",
      price: decimal(variant.price),
      stock: String(variant.stock),
      isActive: variant.isActive,
    })),
    images: product.images.map((image) => ({ url: image.url, alt: image.alt })),
  };
}
