"use server";

import { z } from "zod";

import { getSessionUser } from "@/lib/auth/session";
import { getProductCardsBySlugs } from "@/lib/catalog/queries";
import type { ProductCardData } from "@/lib/catalog/types";
import { db } from "@/lib/db";

export type WishlistResult =
  | { ok: true; wishlisted: boolean }
  | { ok: false; requiresLogin: boolean; error: string };

const productIdSchema = z.string().trim().min(1).max(40);

export async function toggleWishlist(productIdInput: string): Promise<WishlistResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, requiresLogin: true, error: "Sign in to save pieces to your wishlist." };

  const productId = productIdSchema.safeParse(productIdInput);
  if (!productId.success) return { ok: false, requiresLogin: false, error: "Invalid product." };

  const product = await db.product.findFirst({ where: { id: productId.data, status: "ACTIVE" }, select: { id: true } });
  if (!product) return { ok: false, requiresLogin: false, error: "This product is no longer available." };

  const wishlist = await db.wishlist.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  const existing = await db.wishlistItem.findUnique({
    where: { wishlistId_productId: { wishlistId: wishlist.id, productId: product.id } },
  });

  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    return { ok: true, wishlisted: false };
  }
  await db.wishlistItem.create({ data: { wishlistId: wishlist.id, productId: product.id } });
  return { ok: true, wishlisted: true };
}

const slugsSchema = z.array(z.string().trim().min(1).max(120)).max(12);

/** Product cards for the "recently viewed" strip (slugs come from the visitor's own browser storage). */
export async function fetchRecentlyViewed(slugsInput: string[]): Promise<ProductCardData[]> {
  const slugs = slugsSchema.safeParse(slugsInput);
  if (!slugs.success) return [];
  return getProductCardsBySlugs(slugs.data);
}
