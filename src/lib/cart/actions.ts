"use server";

import { z } from "zod";

import { storeConfig } from "@/config/store";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { normalizeDiscountCode, resolveDiscount } from "@/lib/discounts/service";
import { showSampleData } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { rateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/request";
import { customizationSelect, resolveLineOptions } from "@/lib/customization/server";
import { personalizationKey, personalizationSchema, type Personalization } from "@/lib/personalization/options";

import { buildCartView, findCurrentCart, getCartView, getOrCreateCart, loadCart } from "./service";
import type { CartActionResult, CartView, StorefrontState } from "./types";

const idSchema = z.string().trim().min(1).max(40);
const quantitySchema = z.number().int().min(0).max(storeConfig.cart.maxQuantityPerLine);

async function fail(error: string): Promise<CartActionResult> {
  return { ok: false, cart: await getCartView(), error };
}

async function viewOf(cartId: string): Promise<CartView> {
  return buildCartView(await loadCart(cartId));
}

/** Everything the client needs to hydrate the bag, wishlist hearts and account state. */
export async function fetchStorefrontState(): Promise<StorefrontState> {
  const [cart, user] = await Promise.all([getCartView(), getSessionUser()]);
  let wishlistProductIds: string[] = [];
  if (user) {
    const items = await db.wishlistItem.findMany({
      where: { wishlist: { userId: user.id } },
      select: { productId: true },
    });
    wishlistProductIds = items.map((item) => item.productId);
  }
  return { cart, wishlistProductIds, user: user ? { name: user.name, email: user.email } : null };
}

export async function addToCart(variantIdInput: string, quantityInput: number): Promise<CartActionResult> {
  return addLine(variantIdInput, quantityInput, null);
}

/**
 * Adds a personalised piece from the studio. The choices are re-validated
 * here and the fee comes from the product — nothing priced by the browser.
 */
export async function addPersonalizedToCart(
  variantIdInput: string,
  quantityInput: number,
  personalizationInput: unknown,
): Promise<CartActionResult> {
  const personalization = personalizationSchema.safeParse(personalizationInput);
  if (!personalization.success) {
    return fail(personalization.error.issues[0]?.message ?? "Please check your personalisation.");
  }
  return addLine(variantIdInput, quantityInput, personalization.data);
}

async function addLine(
  variantIdInput: string,
  quantityInput: number,
  personalization: Personalization | null,
): Promise<CartActionResult> {
  const variantId = idSchema.safeParse(variantIdInput);
  const quantity = quantitySchema.safeParse(quantityInput);
  if (!variantId.success || !quantity.success || quantity.data < 1) return fail("Please choose a valid option.");

  const limit = await rateLimit({ scope: "cart", identifier: await getClientIp(), limit: 120, windowSeconds: 60 });
  if (!limit.ok) return fail("You're going a little fast. Please try again in a moment.");

  try {
    const variant = await db.productVariant.findUnique({
      where: { id: variantId.data },
      select: {
        id: true,
        stock: true,
        isActive: true,
        product: { select: { status: true, isSample: true, isPersonalizable: true, customization: { select: customizationSelect } } },
      },
    });
    const visible =
      variant &&
      variant.isActive &&
      variant.product.status === "ACTIVE" &&
      (!variant.product.isSample || showSampleData());
    if (!variant || !visible) return fail("This item is no longer available.");
    if (personalization && !variant.product.isPersonalizable) return fail("This piece can't be personalised.");
    // Size, lining, pattern and extras must exist, be in stock and belong to a live studio.
    const options = resolveLineOptions(variant.product.customization, personalization);
    if (!options.ok) return fail(options.error);

    const key = personalization ? personalizationKey(personalization) : "";
    const perLineCap = personalization ? storeConfig.personalization.maxQuantityPerDesign : storeConfig.cart.maxQuantityPerLine;
    const cart = await getOrCreateCart();
    const existing = cart.items.find((item) => item.variantId === variant.id && item.personalizationKey === key);
    // Personalised and plain lines of the same colour draw on the same stock.
    const otherLinesOfVariant = cart.items
      .filter((item) => item.variantId === variant.id && item !== existing)
      .reduce((sum, item) => sum + item.quantity, 0);
    const max = Math.min(variant.stock - otherLinesOfVariant, perLineCap);
    if (variant.stock <= 0) return fail("Sorry, this colour is sold out.");

    const desired = (existing?.quantity ?? 0) + quantity.data;
    if (desired > max) {
      if (max <= 0) return fail("You already have all the available stock of this colour in your bag.");
      return fail(existing ? `You already have ${existing.quantity} in your bag — only ${max} available.` : `Only ${max} available.`);
    }
    if (!existing && cart.items.length >= storeConfig.cart.maxLines) {
      return fail("Your bag is full. Please check out or remove an item first.");
    }

    await db.cartItem.upsert({
      where: { cartId_variantId_personalizationKey: { cartId: cart.id, variantId: variant.id, personalizationKey: key } },
      update: { quantity: desired },
      create: {
        cartId: cart.id,
        variantId: variant.id,
        quantity: desired,
        personalizationKey: key,
        personalization: personalization ?? undefined,
      },
    });
    const message = personalization ? `${personalization.name}'s bonnet is in your bag.` : "Added to your bag.";
    return { ok: true, cart: await viewOf(cart.id), message };
  } catch (error) {
    logger.error("addToCart failed", describeError(error));
    return fail("We couldn't add that just now. Please try again.");
  }
}

export async function updateCartItem(itemIdInput: string, quantityInput: number): Promise<CartActionResult> {
  const itemId = idSchema.safeParse(itemIdInput);
  const quantity = quantitySchema.safeParse(quantityInput);
  if (!itemId.success || !quantity.success) return fail("Please choose a valid quantity.");

  const cart = await findCurrentCart();
  const item = cart?.items.find((line) => line.id === itemId.data);
  if (!cart || !item) return fail("That item is no longer in your bag.");

  if (quantity.data === 0) {
    await db.cartItem.delete({ where: { id: item.id } });
    return { ok: true, cart: await viewOf(cart.id) };
  }

  const perLineCap = item.personalizationKey ? storeConfig.personalization.maxQuantityPerDesign : storeConfig.cart.maxQuantityPerLine;
  const otherLinesOfVariant = cart.items
    .filter((line) => line.variantId === item.variantId && line.id !== item.id)
    .reduce((sum, line) => sum + line.quantity, 0);
  const max = Math.min(item.variant.stock - otherLinesOfVariant, perLineCap);
  if (quantity.data > max) {
    return fail(max > 0 ? `Only ${max} available.` : "Sorry, this option is now sold out.");
  }
  await db.cartItem.update({ where: { id: item.id }, data: { quantity: quantity.data } });
  return { ok: true, cart: await viewOf(cart.id) };
}

export async function removeCartItem(itemIdInput: string): Promise<CartActionResult> {
  return updateCartItem(itemIdInput, 0);
}

export async function applyDiscountCode(rawCode: string): Promise<CartActionResult> {
  const code = normalizeDiscountCode(String(rawCode ?? ""));
  if (!code) return fail("Enter a discount code.");

  const limit = await rateLimit({ scope: "discount", identifier: await getClientIp(), limit: 15, windowSeconds: 600 });
  if (!limit.ok) return fail("Too many attempts. Please try again later.");

  const cart = await findCurrentCart();
  if (!cart || cart.items.length === 0) return fail("Add something to your bag first.");

  const view = await buildCartView(cart);
  const resolved = await resolveDiscount(code, { subtotalPesewas: view.subtotalPesewas });
  if (!resolved.ok) return fail(resolved.reason);

  await db.cart.update({ where: { id: cart.id }, data: { discountCode: resolved.rule.code } });
  return { ok: true, cart: await viewOf(cart.id), message: "Discount applied." };
}

export async function removeDiscountCode(): Promise<CartActionResult> {
  const cart = await findCurrentCart();
  if (!cart) return fail("Your bag is empty.");
  await db.cart.update({ where: { id: cart.id }, data: { discountCode: null } });
  return { ok: true, cart: await viewOf(cart.id) };
}
