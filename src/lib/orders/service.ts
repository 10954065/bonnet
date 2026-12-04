import "server-only";

import { revalidateTag } from "next/cache";

import { storeConfig } from "@/config/store";
import type { DeliveryMethod, Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/cache-tags";
import { cartInclude, emptyCart } from "@/lib/cart/service";
import type { CheckoutData } from "@/lib/checkout/schema";
import { getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { resolveDiscount } from "@/lib/discounts/service";
import { showSampleData } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { toDecimalString, toPesewas } from "@/lib/money";
import { computeTotals, type Totals } from "@/lib/pricing";
import { orderConfiguration, resolveLineOptions } from "@/lib/customization/server";
import { parseStoredPersonalization } from "@/lib/personalization/options";
import { linePricing } from "@/lib/personalization/pricing";
import { generateOrderNumber, generateToken, hashToken } from "@/lib/security/tokens";
import { verifyTransaction, type PaystackVerification } from "@/lib/payments/paystack";

export class CheckoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CheckoutError";
  }
}

class StockConflictError extends Error {}

// ─── Delivery quote ──────────────────────────────────────────────────────────

export interface DeliveryQuote {
  method: DeliveryMethod;
  feePesewas: number;
  label: string;
  etaLabel: string | null;
}

/** Server-side delivery option for a region (or pickup). Never trusts a client-supplied fee. */
export async function quoteDelivery(
  input: { deliveryMethod: "DELIVERY" | "PICKUP"; region?: string },
  client: Prisma.TransactionClient | typeof db = db,
): Promise<DeliveryQuote> {
  const settings = await getStoreSettings();
  if (input.deliveryMethod === "PICKUP") {
    if (!settings.pickupEnabled) throw new CheckoutError("Pickup is not available at the moment.");
    return { method: "PICKUP", feePesewas: 0, label: "Pickup", etaLabel: settings.pickupAddress };
  }
  const zone = input.region
    ? await client.deliveryZone.findFirst({ where: { region: input.region, isActive: true } })
    : null;
  if (!zone) throw new CheckoutError("We don't deliver to that region yet. Please contact us.");
  return {
    method: zone.method,
    feePesewas: toPesewas(zone.fee),
    label: zone.method === "LOCAL" ? "Local delivery" : "Nationwide delivery",
    etaLabel: zone.etaLabel,
  };
}

function taxRule(settings: Awaited<ReturnType<typeof getStoreSettings>>) {
  return { enabled: settings.taxEnabled, ratePercent: settings.taxRate, inclusive: settings.taxInclusive };
}

// ─── Order creation ──────────────────────────────────────────────────────────

export interface CreatedOrder {
  orderId: string;
  orderNumber: string;
  totalPesewas: number;
  email: string;
  /** Raw guest access token (only returned on creation; only its hash is stored). */
  accessToken: string | null;
  existing: boolean;
}

/**
 * Converts the customer's cart into an order inside a single transaction:
 * re-prices every line from the database, re-validates the discount, and
 * reserves stock with conditional decrements so two shoppers can never buy
 * the last item twice. Duplicate submissions (same idempotency key) return
 * the original order.
 */
export async function createOrderFromCart(
  input: CheckoutData,
  context: { cartId: string; userId: string | null },
): Promise<CreatedOrder> {
  const existing = await db.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: { id: true, orderNumber: true, total: true, email: true, cartId: true },
  });
  if (existing) {
    if (existing.cartId !== context.cartId) throw new CheckoutError("This checkout session has expired. Please try again.");
    return {
      orderId: existing.id,
      orderNumber: existing.orderNumber,
      totalPesewas: toPesewas(existing.total),
      email: existing.email,
      accessToken: null,
      existing: true,
    };
  }

  const settings = await getStoreSettings();
  const accessToken = generateToken();

  const order = await db.$transaction(
    async (tx) => {
      const cart = await tx.cart.findUnique({ where: { id: context.cartId }, include: cartInclude });
      if (!cart || cart.items.length === 0) throw new CheckoutError("Your bag is empty.");

      const lines = cart.items.map((item) => {
        const { variant } = item;
        const product = variant.product;
        const visible = product.status === "ACTIVE" && variant.isActive && (!product.isSample || showSampleData());
        if (!visible) throw new CheckoutError(`${product.name} is no longer available. Please remove it from your bag.`);
        if (item.quantity > storeConfig.cart.maxQuantityPerLine) throw new CheckoutError("Please reduce the quantity of an item.");
        const personalization = parseStoredPersonalization(item.personalization);
        if (item.personalizationKey && !personalization) throw new CheckoutError(`Please re-create the personalisation for ${product.name}.`);
        // Studio options are re-checked and re-priced here, inside the order transaction.
        const options = resolveLineOptions(product.customization, personalization);
        if (!options.ok) throw new CheckoutError(`${product.name}: ${options.error}`);
        const pricing = linePricing(product, variant, personalization !== null, options.optionsPesewas);
        const configuration = personalization
          ? orderConfiguration({
              productId: product.id,
              variantId: variant.id,
              personalizationKey: item.personalizationKey,
              personalization,
              customization: product.customization,
              resolved: options,
            })
          : null;
        return {
          item,
          variant,
          product,
          personalization,
          configuration,
          feePesewas: pricing.feePesewas,
          unitPricePesewas: pricing.unitPesewas,
          quantity: item.quantity,
        };
      });

      const delivery = await quoteDelivery(input.delivery, tx);
      const subtotalPesewas = lines.reduce((sum, line) => sum + line.unitPricePesewas * line.quantity, 0);

      let discount: Awaited<ReturnType<typeof resolveDiscount>> | null = null;
      if (cart.discountCode) {
        discount = await resolveDiscount(cart.discountCode, {
          subtotalPesewas,
          customer: { email: input.contact.email, userId: context.userId },
          client: tx,
        });
        if (!discount.ok) throw new CheckoutError(`Discount code ${cart.discountCode}: ${discount.reason} Remove it to continue.`);
      }

      const totals: Totals = computeTotals({
        lines,
        discount: discount?.ok ? discount.rule : null,
        deliveryFeePesewas: delivery.feePesewas,
        freeDeliveryThresholdPesewas: delivery.method === "PICKUP" ? null : settings.freeDeliveryThresholdPesewas,
        tax: taxRule(settings),
      });

      // Reserve stock atomically: the update only succeeds while enough stock remains.
      for (const line of lines) {
        const reserved = await tx.productVariant.updateMany({
          where: { id: line.variant.id, isActive: true, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        });
        if (reserved.count !== 1) {
          throw new CheckoutError(`Sorry — ${line.product.name} (${line.variant.name}) just sold out or has limited stock. Please update your bag.`);
        }
      }

      if (discount?.ok) {
        const claimed = await tx.$executeRaw`
          UPDATE "Discount" SET "usedCount" = "usedCount" + 1, "updatedAt" = now()
          WHERE "id" = ${discount.id} AND ("maxUses" IS NULL OR "usedCount" < "maxUses")`;
        if (claimed !== 1) throw new CheckoutError("That discount code has just reached its usage limit.");
      }

      const created = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(storeConfig.checkout.orderNumberPrefix),
          idempotencyKey: input.idempotencyKey,
          cartId: cart.id,
          userId: context.userId,
          email: input.contact.email,
          firstName: input.contact.firstName,
          lastName: input.contact.lastName,
          phone: input.contact.phone,
          deliveryMethod: delivery.method,
          region: input.delivery.deliveryMethod === "DELIVERY" ? (input.delivery.region ?? null) : null,
          city: input.delivery.deliveryMethod === "DELIVERY" ? (input.delivery.city ?? null) : null,
          addressLine: input.delivery.deliveryMethod === "DELIVERY" ? (input.delivery.addressLine ?? null) : null,
          deliveryInstructions: input.delivery.instructions || null,
          status: "PENDING_PAYMENT",
          paymentStatus: totals.totalPesewas === 0 ? "PAID" : "UNPAID",
          subtotal: toDecimalString(totals.subtotalPesewas),
          discountTotal: toDecimalString(totals.discountPesewas),
          deliveryFee: toDecimalString(totals.deliveryFeePesewas),
          taxTotal: toDecimalString(totals.taxPesewas),
          total: toDecimalString(totals.totalPesewas),
          discountId: discount?.ok ? discount.id : null,
          discountCode: discount?.ok ? discount.rule.code : null,
          accessTokenHash: hashToken(accessToken),
          stockReserved: true,
          reservationExpiresAt: new Date(Date.now() + storeConfig.checkout.reservationMinutes * 60 * 1000),
          items: {
            create: lines.map((line) => ({
              productId: line.product.id,
              variantId: line.variant.id,
              productName: line.product.name,
              productSlug: line.product.slug,
              variantName: line.variant.name,
              sku: line.variant.sku,
              color: line.variant.color,
              size: line.variant.size,
              imageUrl: line.variant.imageUrl ?? line.product.images[0]?.url ?? null,
              unitPrice: toDecimalString(line.unitPricePesewas),
              // The satin colour is kept with the snapshot so the design can be re-drawn exactly as ordered.
              personalization: line.personalization
                ? { ...line.personalization, satinHex: line.variant.colorHex, ...(line.configuration ? { configuration: line.configuration } : {}) }
                : undefined,
              personalizationFee: toDecimalString(line.feePesewas),
              quantity: line.quantity,
              lineTotal: toDecimalString(line.unitPricePesewas * line.quantity),
            })),
          },
          ...(discount?.ok
            ? { discountUsage: { create: { discountId: discount.id, email: input.contact.email, userId: context.userId } } }
            : {}),
        },
        select: { id: true, orderNumber: true, total: true, email: true },
      });

      if (totals.totalPesewas === 0) {
        await tx.order.update({ where: { id: created.id }, data: { status: "PAID", paidAt: new Date() } });
        await emptyCart(cart.id, tx);
      }
      return created;
    },
    { timeout: 20_000 },
  );

  revalidateTag(TAGS.catalog, "max");
  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    totalPesewas: toPesewas(order.total),
    email: order.email,
    accessToken,
    existing: false,
  };
}

// ─── Cancellation & reservation release ──────────────────────────────────────

/**
 * Cancels an order and returns its reserved stock and discount usage.
 * Guarded by status so concurrent calls cannot restock twice.
 */
export async function cancelOrder(
  orderId: string,
  options: { reason: string; allowedStatuses?: ("PENDING_PAYMENT" | "PAID" | "PROCESSING")[] } = { reason: "Cancelled" },
): Promise<boolean> {
  const allowed = options.allowedStatuses ?? ["PENDING_PAYMENT"];
  const result = await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, discountUsage: true } });
    if (!order || !allowed.includes(order.status as (typeof allowed)[number])) return false;

    const updated = await tx.order.updateMany({
      where: { id: orderId, status: order.status },
      data: {
        status: "CANCELLED",
        stockReserved: false,
        cancelledAt: new Date(),
        paymentStatus: order.paymentStatus === "UNPAID" || order.paymentStatus === "PENDING" ? "FAILED" : order.paymentStatus,
        adminNotes: [order.adminNotes, options.reason].filter(Boolean).join("\n"),
      },
    });
    if (updated.count !== 1) return false;

    if (order.stockReserved) {
      for (const item of order.items) {
        if (!item.variantId) continue;
        await tx.productVariant.updateMany({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
      }
    }
    if (order.discountUsage) {
      await tx.discountUsage.delete({ where: { id: order.discountUsage.id } });
      await tx.$executeRaw`UPDATE "Discount" SET "usedCount" = GREATEST("usedCount" - 1, 0) WHERE "id" = ${order.discountUsage.discountId}`;
    }
    return true;
  });
  if (result) revalidateTag(TAGS.catalog, "max");
  return result;
}

/** Releases stock held by unpaid orders whose reservation window has passed. */
export async function releaseExpiredReservations(limit = 50): Promise<{ released: number; recovered: number }> {
  const expired = await db.order.findMany({
    where: { status: "PENDING_PAYMENT", stockReserved: true, reservationExpiresAt: { lt: new Date() } },
    select: { id: true, payments: { where: { status: "INITIALIZED" }, select: { reference: true } } },
    take: limit,
  });

  let released = 0;
  let recovered = 0;
  for (const order of expired) {
    // A customer may have paid moments before expiry — check before releasing their stock.
    let paid = false;
    for (const payment of order.payments) {
      try {
        const outcome = await confirmPayment(payment.reference);
        if (outcome.status === "paid" || outcome.status === "already-paid") paid = true;
      } catch (error) {
        logger.warn("Could not verify payment before releasing reservation", { reference: payment.reference, ...describeError(error) });
      }
    }
    if (paid) {
      recovered += 1;
      continue;
    }
    if (await cancelOrder(order.id, { reason: "Payment not completed — reservation expired." })) released += 1;
  }
  return { released, recovered };
}

// ─── Payment confirmation ────────────────────────────────────────────────────

export type ConfirmOutcome =
  | { status: "paid"; orderId: string; orderNumber: string }
  | { status: "already-paid"; orderId: string; orderNumber: string }
  | { status: "pending"; orderNumber: string }
  | { status: "failed"; orderNumber: string; message: string }
  | { status: "mismatch"; orderNumber: string }
  | { status: "unknown" };

const FAILED_STATES = new Set(["failed", "abandoned", "reversed"]);

/**
 * Verifies a payment with Paystack and, if successful, marks the order paid.
 * Idempotent: safe to call from the redirect callback, the webhook, polling
 * and the expiry job — only the first successful call changes anything.
 */
export async function confirmPayment(reference: string): Promise<ConfirmOutcome> {
  const payment = await db.payment.findUnique({
    where: { reference },
    include: { order: { select: { id: true, orderNumber: true } } },
  });
  if (!payment) return { status: "unknown" };
  if (payment.status === "SUCCESS") {
    return { status: "already-paid", orderId: payment.order.id, orderNumber: payment.order.orderNumber };
  }

  const verification = await verifyTransaction(reference);
  return applyVerification(payment.id, verification);
}

export async function applyVerification(paymentId: string, verification: PaystackVerification): Promise<ConfirmOutcome> {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    include: { order: { select: { id: true, orderNumber: true } } },
  });
  if (!payment) return { status: "unknown" };
  const { orderNumber } = payment.order;

  if (verification.status !== "success") {
    if (FAILED_STATES.has(verification.status)) {
      await db.payment.updateMany({
        where: { id: payment.id, status: "INITIALIZED" },
        data: {
          status: verification.status === "abandoned" ? "ABANDONED" : "FAILED",
          gatewayResponse: verification.gateway_response ?? verification.status,
          verifiedAt: new Date(),
        },
      });
      await db.order.updateMany({
        where: { id: payment.order.id, status: "PENDING_PAYMENT" },
        data: { paymentStatus: "FAILED" },
      });
      return { status: "failed", orderNumber, message: verification.gateway_response ?? "The payment was not completed." };
    }
    return { status: "pending", orderNumber };
  }

  // Never trust the amount: it must match exactly what we asked Paystack to charge.
  if (verification.reference !== payment.reference || verification.amount !== payment.amount || verification.currency !== payment.currency) {
    logger.error("Paystack verification mismatch", {
      reference: payment.reference,
      expectedAmount: payment.amount,
      receivedAmount: verification.amount,
      currency: verification.currency,
    });
    await db.payment.update({
      where: { id: payment.id },
      data: { status: "FAILED", gatewayResponse: "Verification mismatch — review required", verifiedAt: new Date() },
    });
    await db.order.update({
      where: { id: payment.order.id },
      data: { adminNotes: `Payment ${payment.reference} failed verification (amount/currency mismatch). Review in Paystack.` },
    });
    return { status: "mismatch", orderNumber };
  }

  const paidAt = verification.paid_at ? new Date(verification.paid_at) : new Date();
  const paymentData = {
    status: "SUCCESS" as const,
    paidAt,
    verifiedAt: new Date(),
    channel: verification.channel ?? null,
    gatewayResponse: verification.gateway_response ?? null,
  };

  const markPaid = (restock: boolean) =>
    db.$transaction(async (tx) => {
      const claimed = await tx.payment.updateMany({ where: { id: payment.id, status: { not: "SUCCESS" } }, data: paymentData });
      if (claimed.count === 0) return "already" as const;

      const order = await tx.order.findUniqueOrThrow({ where: { id: payment.order.id }, include: { items: true } });
      if (order.status === "PENDING_PAYMENT" || order.status === "CANCELLED") {
        let note: string | null = null;
        if (order.status === "CANCELLED") {
          if (restock) {
            // The reservation had expired: try to take the stock again.
            for (const item of order.items) {
              if (!item.variantId) continue;
              const reserved = await tx.productVariant.updateMany({
                where: { id: item.variantId, stock: { gte: item.quantity } },
                data: { stock: { decrement: item.quantity } },
              });
              if (reserved.count !== 1) throw new StockConflictError();
            }
          } else {
            note = "Payment received after the reservation expired and an item is no longer in stock. Contact the customer and refund if needed.";
          }
        }
        await tx.order.update({
          where: { id: order.id },
          data: {
            status: "PAID",
            paymentStatus: "PAID",
            paidAt,
            cancelledAt: null,
            stockReserved: order.status === "CANCELLED" ? restock : order.stockReserved,
            adminNotes: note ? [order.adminNotes, note].filter(Boolean).join("\n") : order.adminNotes,
          },
        });
      } else if (order.paymentStatus !== "PAID") {
        await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "PAID", paidAt } });
      }
      if (order.cartId) await emptyCart(order.cartId, tx);
      return "paid" as const;
    });

  let result: "paid" | "already";
  try {
    result = await markPaid(true);
  } catch (error) {
    if (!(error instanceof StockConflictError)) throw error;
    result = await markPaid(false);
  }

  if (result === "already") return { status: "already-paid", orderId: payment.order.id, orderNumber };

  revalidateTag(TAGS.catalog, "max");
  const { sendOrderPaidEmails } = await import("@/lib/email/order-emails");
  await sendOrderPaidEmails(payment.order.id).catch((error: unknown) =>
    logger.error("Order emails failed", { orderNumber, ...describeError(error) }),
  );
  return { status: "paid", orderId: payment.order.id, orderNumber };
}

// ─── Order access ────────────────────────────────────────────────────────────

export function orderAccessCookieName(orderNumber: string): string {
  return `mhm_order_${orderNumber.replace(/[^A-Z0-9-]/gi, "")}`;
}

export function tokenMatchesOrder(token: string | undefined | null, accessTokenHash: string | null): boolean {
  if (!token || !accessTokenHash) return false;
  return hashToken(token) === accessTokenHash;
}
