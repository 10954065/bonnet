"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { checkbox, intField, invalid, isAllowedImageUrl, optionalText, read, requiredText, slugField, type AdminFormState } from "@/lib/admin/form";
import { Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/cache-tags";
import { db } from "@/lib/db";

const imageUrl = z
  .string()
  .trim()
  .max(1000)
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .refine((value) => value === null || isAllowedImageUrl(value), "Upload the image, or use an Unsplash or Cloudinary link.");

const baseFields = {
  id: z.string().max(40).optional(),
  name: requiredText(80),
  slug: slugField,
  description: optionalText(600),
  imageUrl,
  sortOrder: intField(0, 9999),
  isActive: checkbox,
  seoTitle: optionalText(70),
  seoDescription: optionalText(170),
};

const categorySchema = z.object({ ...baseFields, parentId: z.string().max(40).transform((value) => (value === "" ? null : value)) });
const collectionSchema = z.object({ ...baseFields, tagline: optionalText(80), isFeatured: checkbox });

function common(formData: FormData) {
  return {
    id: read(formData, "id") || undefined,
    name: read(formData, "name"),
    slug: read(formData, "slug"),
    description: read(formData, "description"),
    imageUrl: read(formData, "imageUrl"),
    sortOrder: read(formData, "sortOrder") || "0",
    isActive: read(formData, "isActive"),
    seoTitle: read(formData, "seoTitle"),
    seoDescription: read(formData, "seoDescription"),
  };
}

function duplicateSlug(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function refresh() {
  updateTag(TAGS.catalog);
  revalidatePath("/admin/catalogue");
}

export async function saveCategory(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const parsed = categorySchema.safeParse({ ...common(formData), parentId: read(formData, "parentId") });
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...data } = parsed.data;
  if (id && data.parentId === id) return { status: "error", message: "A category can't be its own parent." };
  if (data.parentId) {
    const parent = await db.category.findUnique({ where: { id: data.parentId }, select: { parentId: true } });
    if (!parent) return { status: "error", message: "Parent category not found." };
    if (parent.parentId) return { status: "error", message: "Categories can be nested one level deep." };
  }
  try {
    const saved = id ? await db.category.update({ where: { id }, data }) : await db.category.create({ data });
    await logActivity({ user: auth.user, action: id ? "category.update" : "category.create", entityType: "Category", entityId: saved.id, summary: saved.name });
  } catch (error) {
    if (duplicateSlug(error)) return { status: "error", message: "Another category already uses this web address.", fieldErrors: { slug: "Already in use." } };
    throw error;
  }
  refresh();
  return { status: "success", message: id ? "Category saved." : "Category created." };
}

export async function saveCollection(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const parsed = collectionSchema.safeParse({ ...common(formData), tagline: read(formData, "tagline"), isFeatured: read(formData, "isFeatured") });
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...data } = parsed.data;
  try {
    const saved = id ? await db.collection.update({ where: { id }, data }) : await db.collection.create({ data });
    await logActivity({ user: auth.user, action: id ? "collection.update" : "collection.create", entityType: "Collection", entityId: saved.id, summary: saved.name });
  } catch (error) {
    if (duplicateSlug(error)) return { status: "error", message: "Another collection already uses this web address.", fieldErrors: { slug: "Already in use." } };
    throw error;
  }
  refresh();
  return { status: "success", message: id ? "Collection saved." : "Collection created." };
}

/** Deletes an empty category or collection; ones still holding products are hidden instead. */
export async function deleteTaxonomy(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const kind = read(formData, "kind");
  const id = read(formData, "id").slice(0, 40);

  if (kind === "category") {
    const category = await db.category.findUnique({ where: { id }, select: { name: true, _count: { select: { products: true, children: true } } } });
    if (!category) return { status: "error", message: "Category not found." };
    if (category._count.products > 0 || category._count.children > 0) {
      await db.category.update({ where: { id }, data: { isActive: false } });
      refresh();
      return { status: "success", message: "This category still has products or sub-categories, so it was hidden instead of deleted." };
    }
    await db.category.delete({ where: { id } });
    await logActivity({ user: auth.user, action: "category.delete", entityType: "Category", entityId: id, summary: category.name });
  } else if (kind === "collection") {
    const collection = await db.collection.findUnique({ where: { id }, select: { name: true } });
    if (!collection) return { status: "error", message: "Collection not found." };
    await db.collection.delete({ where: { id } });
    await logActivity({ user: auth.user, action: "collection.delete", entityType: "Collection", entityId: id, summary: collection.name });
  } else {
    return { status: "error", message: "Unknown item." };
  }
  refresh();
  return { status: "success", message: "Deleted." };
}
