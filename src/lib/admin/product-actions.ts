"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { checkbox, invalid, isAllowedImageUrl, money, optionalMoney, optionalText, read, requiredText, slugField, type AdminFormState } from "@/lib/admin/form";
import { Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { describeError, logger } from "@/lib/logger";

const hex = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value.startsWith("#") ? value : `#${value}`))
  .nullable()
  .pipe(z.union([z.null(), z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit colour like #2B3F9E.")]));

const variantSchema = z.object({
  id: z.string().max(40).optional(),
  name: requiredText(80, "Each option needs a name."),
  sku: z.string().trim().min(1, "Each option needs a SKU.").max(64).regex(/^[A-Za-z0-9._-]+$/, "SKUs use letters, numbers, dots, dashes."),
  color: optionalText(60),
  colorHex: hex,
  size: optionalText(40),
  price: optionalMoney,
  stock: z.coerce.number().int("Stock must be a whole number.").min(0, "Stock can't be negative.").max(100000),
  isActive: z.boolean(),
});

const imageSchema = z.object({
  url: z
    .string()
    .trim()
    .max(1000)
    .refine(isAllowedImageUrl, "Images must be uploaded, or linked from Cloudinary or Unsplash."),
  alt: z.string().trim().min(1, "Describe each image for screen readers and search.").max(200),
});

const productSchema = z.object({
  id: z.string().max(40).optional(),
  name: requiredText(120),
  slug: slugField,
  sku: z.string().trim().min(1, "Required").max(64).regex(/^[A-Za-z0-9._-]+$/, "Letters, numbers, dots and dashes only."),
  shortDescription: optionalText(240),
  description: requiredText(5000),
  details: optionalText(3000),
  careInstructions: optionalText(2000),
  price: money,
  compareAtPrice: optionalMoney,
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  badge: z.enum(["", "BESTSELLER", "NEW_ARRIVAL", "LIMITED_EDITION", "SALE"]).transform((value) => (value === "" ? null : value)),
  categoryId: z.string().max(40).transform((value) => (value === "" ? null : value)),
  collectionIds: z.array(z.string().max(40)).max(30),
  isFeatured: checkbox,
  isBestseller: checkbox,
  isPersonalizable: checkbox,
  personalizationFee: optionalMoney,
  tags: z
    .string()
    .max(500)
    .transform((value) => [...new Set(value.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean))].slice(0, 20)),
  seoTitle: optionalText(70),
  seoDescription: optionalText(170),
  variants: z.array(variantSchema).min(1, "Add at least one option (for example a colour).").max(60),
  images: z.array(imageSchema).max(12),
});

function parseJsonField(formData: FormData, key: string): unknown {
  try {
    return JSON.parse(read(formData, key) || "[]");
  } catch {
    return [];
  }
}

function friendlyUniqueError(error: unknown): string | null {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
    const target = String((error.meta as { target?: unknown } | undefined)?.target ?? "");
    if (target.includes("slug")) return "Another product already uses this web address (slug).";
    return "That SKU is already used by another product or option.";
  }
  return null;
}

export async function saveProduct(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;

  const parsed = productSchema.safeParse({
    id: read(formData, "id") || undefined,
    name: read(formData, "name"),
    slug: read(formData, "slug"),
    sku: read(formData, "sku"),
    shortDescription: read(formData, "shortDescription"),
    description: read(formData, "description"),
    details: read(formData, "details"),
    careInstructions: read(formData, "careInstructions"),
    price: read(formData, "price"),
    compareAtPrice: read(formData, "compareAtPrice"),
    status: read(formData, "status"),
    badge: read(formData, "badge"),
    categoryId: read(formData, "categoryId"),
    collectionIds: formData.getAll("collectionIds").map(String),
    isFeatured: read(formData, "isFeatured"),
    isBestseller: read(formData, "isBestseller"),
    isPersonalizable: read(formData, "isPersonalizable"),
    personalizationFee: read(formData, "personalizationFee"),
    tags: read(formData, "tags"),
    seoTitle: read(formData, "seoTitle"),
    seoDescription: read(formData, "seoDescription"),
    variants: parseJsonField(formData, "variants"),
    images: parseJsonField(formData, "images"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { id, variants, images, collectionIds, ...data } = parsed.data;

  if (data.compareAtPrice !== null && data.compareAtPrice <= data.price) {
    return { status: "error", message: "The compare-at price must be higher than the price.", fieldErrors: { compareAtPrice: "Must be higher than the price." } };
  }
  const skus = variants.map((variant) => variant.sku.toUpperCase());
  if (new Set(skus).size !== skus.length) return { status: "error", message: "Each option needs its own SKU." };

  try {
    const result = await db.$transaction(async (tx) => {
      const existing = id ? await tx.product.findUnique({ where: { id }, select: { id: true, slug: true, publishedAt: true } }) : null;
      if (id && !existing) throw new Error("Product not found");

      const record = {
        ...data,
        publishedAt: data.status === "ACTIVE" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
      };
      const product = existing
        ? await tx.product.update({ where: { id: existing.id }, data: { ...record, collections: { set: collectionIds.map((cid) => ({ id: cid })) } } })
        : await tx.product.create({ data: { ...record, collections: { connect: collectionIds.map((cid) => ({ id: cid })) } } });

      // Options: update the ones kept, add new ones, and retire removed ones (kept if any order refers to them).
      const current = await tx.productVariant.findMany({ where: { productId: product.id }, select: { id: true, _count: { select: { orderItems: true } } } });
      const keptIds = new Set(variants.map((variant) => variant.id).filter(Boolean));
      for (const variant of current.filter((entry) => !keptIds.has(entry.id))) {
        if (variant._count.orderItems > 0) await tx.productVariant.update({ where: { id: variant.id }, data: { isActive: false } });
        else await tx.productVariant.delete({ where: { id: variant.id } });
      }
      for (const [index, variant] of variants.entries()) {
        const { id: variantId, ...fields } = variant;
        const values = { ...fields, sortOrder: index };
        if (variantId && current.some((entry) => entry.id === variantId)) {
          await tx.productVariant.update({ where: { id: variantId }, data: values });
        } else {
          await tx.productVariant.create({ data: { ...values, productId: product.id } });
        }
      }

      await tx.productImage.deleteMany({ where: { productId: product.id } });
      if (images.length > 0) {
        await tx.productImage.createMany({ data: images.map((image, index) => ({ ...image, productId: product.id, sortOrder: index })) });
      }
      return { product, previousSlug: existing?.slug ?? null };
    });

    updateTag(TAGS.catalog);
    updateTag(TAGS.product(result.product.slug));
    if (result.previousSlug && result.previousSlug !== result.product.slug) updateTag(TAGS.product(result.previousSlug));
    revalidatePath("/admin/products");

    await logActivity({
      user: auth.user,
      action: id ? "product.update" : "product.create",
      entityType: "Product",
      entityId: result.product.id,
      summary: `${id ? "Updated" : "Created"} ${result.product.name}`,
    });
    return id
      ? { status: "success", message: "Product saved." }
      : { status: "success", message: "Product created.", redirectTo: `/admin/products/${result.product.id}` };
  } catch (error) {
    const friendly = friendlyUniqueError(error);
    if (friendly) return { status: "error", message: friendly };
    logger.error("saveProduct failed", describeError(error));
    return { status: "error", message: "The product couldn't be saved. Please try again." };
  }
}

/** Deletes a product, or archives it when orders reference it (order history must stay intact). */
export async function deleteProduct(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const id = z.string().min(1).max(40).safeParse(read(formData, "id"));
  if (!id.success) return { status: "error", message: "Product not found." };

  const product = await db.product.findUnique({ where: { id: id.data }, select: { id: true, name: true, slug: true, _count: { select: { orderItems: true } } } });
  if (!product) return { status: "error", message: "Product not found." };

  if (product._count.orderItems > 0) {
    await db.product.update({ where: { id: product.id }, data: { status: "ARCHIVED" } });
  } else {
    await db.product.delete({ where: { id: product.id } });
  }
  updateTag(TAGS.catalog);
  updateTag(TAGS.product(product.slug));
  revalidatePath("/admin/products");
  const archived = product._count.orderItems > 0;
  await logActivity({ user: auth.user, action: archived ? "product.archive" : "product.delete", entityType: "Product", entityId: product.id, summary: `${archived ? "Archived" : "Deleted"} ${product.name}` });
  return {
    status: "success",
    message: archived ? "This product has orders, so it was archived instead of deleted." : "Product deleted.",
    redirectTo: "/admin/products",
  };
}
