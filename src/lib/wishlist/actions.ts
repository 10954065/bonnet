"use server";

import { z } from "zod";

import { getSessionUser } from "@/lib/auth/session";
import { getProductCardsByIds, getProductCardsBySlugs } from "@/lib/catalog/queries";
import type { ProductCardData } from "@/lib/catalog/types";
import { db } from "@/lib/db";

export type WishlistResult = { ok: true; wishlisted: boolean } | { ok: false; error: string };

const WISHLIST_LIMIT = 60;
const productIdSchema = z.string().trim().min(1).max(40);
const productIdsSchema = z.array(productIdSchema).max(WISHLIST_LIMIT);

/**
 * Account wishlist toggle. Guests don't need an account: their wishlist lives
 * in their own browser (see StorefrontProvider) and is merged on sign-in.
 */
export async function toggleWishlist(productIdInput: string): Promise<WishlistResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Please refresh the page and try again." };

  const productId = productIdSchema.safeParse(productIdInput);
  if (!productId.success) return { ok: false, error: "Invalid product." };

  const product = await db.product.findFirst({ where: { id: productId.data, status: "ACTIVE" }, select: { id: true } });
  if (!product) return { ok: false, error: "This product is no longer available." };

  const wishlist = await db.wishlist.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  const existing = await db.wishlistItem.findUnique({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId: product.id } },
  });

  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    return { ok: true, wishlisted: false };
  }
  const count = await db.wishlistItem.count({ where: { wishlistId: wishlist.id } });
  if (count >= WISHLIST_LIMIT) return { ok: false, error: `Your wishlist can hold up to ${WISHLIST_LIMIT} pieces.` };
  await db.wishlistItem.create({ data: { wishlistId: wishlist.id, productId: product.id } });
  return { ok: true, wishlisted: true };
}

/** After sign-in: folds the pieces a visitor saved as a guest into their account. Returns the full wishlist. */
export async function mergeGuestWishlist(productIdsInput: string[]): Promise<string[]> {
  const user = await getSessionUser();
  const parsed = productIdsSchema.safeParse(productIdsInput);
  if (!user || !parsed.success) return [];

  const products = await db.product.findMany({
    where: { id: { in: parsed.data }, status: "ACTIVE" },
    select: { id: true },
  });
  const wishlist = await db.wishlist.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  if (products.length > 0) {
    await db.wishlistItem.createMany({
      data: products.map((product) => ({ wishlistId: wishlist.id, productId: product.id })),
      skipDuplicates: true,
    });
  }
  const items = await db.wishlistItem.findMany({ where: { wishlistId: wishlist.id }, select: { productId: true } });
  return items.map((item) => item.productId);
}

/** Product cards for the wishlist page — works for guests and signed-in customers alike. */
export async function fetchWishlistCards(productIdsInput: string[]): Promise<ProductCardData[]> {
  const parsed = productIdsSchema.safeParse(productIdsInput);
  if (!parsed.success) return [];
  return getProductCardsByIds(parsed.data, WISHLIST_LIMIT);
}

const slugsSchema = z.array(z.string().trim().min(1).max(120)).max(12);

/** Product cards for the "recently viewed" strip (slugs come from the visitor's own browser storage). */
export async function fetchRecentlyViewed(slugsInput: string[]): Promise<ProductCardData[]> {
  const slugs = slugsSchema.safeParse(slugsInput);
  if (!slugs.success) return [];
  return getProductCardsBySlugs(slugs.data);
}
