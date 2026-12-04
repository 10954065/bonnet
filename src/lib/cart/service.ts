import "server-only";

import { cookies } from "next/headers";

import { storeConfig } from "@/config/store";
import type { Prisma } from "@/generated/prisma/client";
import { getSessionUser } from "@/lib/auth/session";
import { getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { resolveDiscount } from "@/lib/discounts/service";
import { isProduction, showSampleData } from "@/lib/env";
import { toPesewas } from "@/lib/money";
import { parseStoredPersonalization } from "@/lib/personalization/options";
import { linePricing } from "@/lib/personalization/pricing";
import { calculateDiscount } from "@/lib/pricing";
import { generateToken, hashToken } from "@/lib/security/tokens";
import { configurationId } from "@/lib/customization/config-id";
import { describeChoices, hasSelection } from "@/lib/customization/options";
import { customizationSelect, resolveLineOptions } from "@/lib/customization/server";

import { EMPTY_CART, type CartLineView, type CartView, type LineIssue } from "./types";

/**
 * Server-side cart. Carts live in the database, keyed by an opaque httpOnly
 * cookie (guests) or the user id (signed in). Prices, stock and discounts are
 * always recalculated here — the browser only ever receives the result.
 */

export const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" },
    include: {
      variant: {
        include: {
          product: {
            select: {
              id: true,
              slug: true,
              name: true,
              status: true,
              isSample: true,
              price: true,
              compareAtPrice: true,
              personalizationFee: true,
              customization: { select: customizationSelect },
              images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true, alt: true } },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.CartInclude;

export type CartRow = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export function cartCookieName(): string {
  return isProduction() ? "__Host-mhm_cart" : "mhm_cart";
}

async function readCartToken(): Promise<string | undefined> {
  return (await cookies()).get(cartCookieName())?.value;
}

/** The current visitor's cart, without creating one. Safe to call while rendering. */
export async function findCurrentCart(): Promise<CartRow | null> {
  const user = await getSessionUser();
  if (user) {
    const owned = await db.cart.findUnique({ where: { userId: user.id }, include: cartInclude });
    if (owned) return owned;
  }
  const token = await readCartToken();
  if (!token) return null;
  const cart = await db.cart.findUnique({ where: { tokenHash: hashToken(token) }, include: cartInclude });
  if (!cart) return null;
  // A cart that belongs to a different (or signed-out) account is never exposed.
  if (cart.userId && cart.userId !== user?.id) return null;
  return cart;
}

/** For server actions only: returns the visitor's cart, creating one (and its cookie) if needed. */
export async function getOrCreateCart(): Promise<CartRow> {
  const user = await getSessionUser();
  const existing = await findCurrentCart();
  if (existing) {
    if (user && !existing.userId) {
      return db.cart.update({ where: { id: existing.id }, data: { userId: user.id }, include: cartInclude });
    }
    return existing;
  }

  const token = generateToken();
  const cart = await db.cart.create({
    data: { tokenHash: hashToken(token), userId: user?.id ?? null },
    include: cartInclude,
  });
  (await cookies()).set(cartCookieName(), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: storeConfig.cart.cookieMaxAgeDays * 24 * 60 * 60,
  });
  return cart;
}

export async function loadCart(cartId: string): Promise<CartRow | null> {
  return db.cart.findUnique({ where: { id: cartId }, include: cartInclude });
}

function lineIssue(item: CartRow["items"][number], maxQuantity: number, optionsValid: boolean): LineIssue | null {
  const { variant } = item;
  const product = variant.product;
  const visible = product.status === "ACTIVE" && variant.isActive && (!product.isSample || showSampleData());
  if (!visible) return "unavailable";
  if (!optionsValid) return "options-changed";
  if (variant.stock <= 0) return "out-of-stock";
  if (item.quantity > maxQuantity) return "insufficient-stock";
  return null;
}

export function toCartLines(cart: CartRow): CartLineView[] {
  return cart.items.map((item) => {
    const { variant } = item;
    const product = variant.product;
    const personalization = parseStoredPersonalization(item.personalization);
    // Studio choices are re-checked and re-priced from the database on every view.
    const options = resolveLineOptions(product.customization, personalization);
    const { unitPesewas: unit, feePesewas } = linePricing(product, variant, personalization !== null, options.ok ? options.optionsPesewas : 0);
    const configuration =
      personalization && hasSelection(personalization.options) && options.ok
        ? { id: configurationId(product.id, variant.id, item.personalizationKey), rows: describeChoices(options.choices) }
        : null;
    const compareRaw = variant.compareAtPrice ?? product.compareAtPrice;
    const compare = compareRaw === null ? null : toPesewas(compareRaw);
    const perLineCap = personalization ? storeConfig.personalization.maxQuantityPerDesign : storeConfig.cart.maxQuantityPerLine;
    const maxQuantity = Math.max(0, Math.min(variant.stock, perLineCap));
    const image = product.images[0];
    return {
      id: item.id,
      variantId: variant.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      variantName: variant.name,
      personalization,
      personalizationFeePesewas: feePesewas,
      configuration,
      color: variant.color,
      colorHex: variant.colorHex,
      size: variant.size,
      imageUrl: variant.imageUrl ?? image?.url ?? null,
      imageAlt: image?.alt ?? product.name,
      unitPricePesewas: unit,
      compareAtPesewas: compare !== null && compare > unit ? compare : null,
      quantity: item.quantity,
      lineTotalPesewas: unit * item.quantity,
      maxQuantity,
      issue: lineIssue(item, maxQuantity, options.ok),
    };
  });
}

export async function buildCartView(cart: CartRow | null): Promise<CartView> {
  const settings = await getStoreSettings();
  if (!cart || cart.items.length === 0) {
    return { ...EMPTY_CART, freeDeliveryThresholdPesewas: settings.freeDeliveryThresholdPesewas };
  }

  const lines = toCartLines(cart);
  const purchasable = lines.filter((line) => line.issue === null);
  const subtotalPesewas = purchasable.reduce((sum, line) => sum + line.lineTotalPesewas, 0);

  let discount: CartView["discount"] = null;
  let discountError: CartView["discountError"] = null;
  if (cart.discountCode) {
    const resolved = await resolveDiscount(cart.discountCode, { subtotalPesewas });
    if (resolved.ok) {
      discount = {
        code: resolved.rule.code,
        description: resolved.description,
        amountPesewas: calculateDiscount(resolved.rule, subtotalPesewas),
      };
    } else {
      discountError = { code: cart.discountCode, message: resolved.reason };
    }
  }

  const threshold = settings.freeDeliveryThresholdPesewas;
  const afterDiscount = subtotalPesewas - (discount?.amountPesewas ?? 0);

  return {
    lines,
    itemCount: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotalPesewas,
    discount,
    discountError,
    freeDeliveryThresholdPesewas: threshold,
    amountToFreeDeliveryPesewas: threshold === null ? null : Math.max(0, threshold - afterDiscount),
    hasIssues: lines.some((line) => line.issue !== null),
  };
}

export async function getCartView(): Promise<CartView> {
  return buildCartView(await findCurrentCart());
}

/** After sign-in, folds the guest cart into the customer's saved cart. */
export async function mergeGuestCartIntoUser(userId: string): Promise<void> {
  const token = await readCartToken();
  if (!token) return;
  const guest = await db.cart.findUnique({ where: { tokenHash: hashToken(token) }, include: { items: true } });
  if (!guest || (guest.userId && guest.userId !== userId)) return;
  if (guest.userId === userId) return;

  const userCart = await db.cart.findUnique({ where: { userId }, include: { items: true } });
  if (!userCart) {
    await db.cart.update({ where: { id: guest.id }, data: { userId } });
    return;
  }

  await db.$transaction(async (tx) => {
    for (const item of guest.items) {
      const existing = userCart.items.find(
        (line) => line.variantId === item.variantId && line.personalizationKey === item.personalizationKey,
      );
      const cap = item.personalizationKey ? storeConfig.personalization.maxQuantityPerDesign : storeConfig.cart.maxQuantityPerLine;
      const quantity = Math.min((existing?.quantity ?? 0) + item.quantity, cap);
      await tx.cartItem.upsert({
        where: {
          cartId_variantId_personalizationKey: {
            cartId: userCart.id,
            variantId: item.variantId,
            personalizationKey: item.personalizationKey,
          },
        },
        update: { quantity },
        create: {
          cartId: userCart.id,
          variantId: item.variantId,
          quantity,
          personalizationKey: item.personalizationKey,
          personalization: item.personalization ?? undefined,
        },
      });
    }
    if (guest.discountCode && !userCart.discountCode) {
      await tx.cart.update({ where: { id: userCart.id }, data: { discountCode: guest.discountCode } });
    }
    await tx.cart.delete({ where: { id: guest.id } });
  });
}

export async function clearCartCookie(): Promise<void> {
  (await cookies()).delete(cartCookieName());
}

/** Empties a cart after a successful order. */
export async function emptyCart(cartId: string, client: Prisma.TransactionClient | typeof db = db): Promise<void> {
  await client.cartItem.deleteMany({ where: { cartId } });
  await client.cart.updateMany({ where: { id: cartId }, data: { discountCode: null } });
}
