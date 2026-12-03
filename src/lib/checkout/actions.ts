"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getSessionUser } from "@/lib/auth/session";
import { buildCartView, findCurrentCart } from "@/lib/cart/service";
import type { CartLineView } from "@/lib/cart/types";
import { getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { resolveDiscount } from "@/lib/discounts/service";
import { isProduction } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { getAccessibleOrder } from "@/lib/orders/access";
import { startPayment } from "@/lib/orders/payments";
import {
  CheckoutError,
  cancelOrder,
  confirmPayment,
  createOrderFromCart,
  orderAccessCookieName,
  quoteDelivery,
  type DeliveryQuote,
} from "@/lib/orders/service";
import { PaystackNotConfiguredError, PaystackRequestError, isPaystackConfigured } from "@/lib/payments/paystack";
import { computeTotals, type Totals } from "@/lib/pricing";
import { rateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/request";

import { checkoutSchema, fieldErrors, type CheckoutInput } from "./schema";

export interface CheckoutQuote {
  lines: CartLineView[];
  totals: Totals;
  delivery: DeliveryQuote;
  discountCode: string | null;
  discountError: string | null;
}

export type QuoteResult = { ok: true; quote: CheckoutQuote } | { ok: false; error: string };

const quoteSchema = z.object({
  deliveryMethod: z.enum(["DELIVERY", "PICKUP"]),
  region: z.string().trim().max(40).optional(),
});

/** Authoritative order summary for the selected delivery option. */
export async function quoteCheckout(input: { deliveryMethod: "DELIVERY" | "PICKUP"; region?: string }): Promise<QuoteResult> {
  const parsed = quoteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Please choose a delivery option." };

  const cart = await findCurrentCart();
  const view = await buildCartView(cart);
  if (!cart || view.lines.length === 0) return { ok: false, error: "Your bag is empty." };
  if (view.hasIssues) return { ok: false, error: "Some items in your bag need attention. Please review your bag." };

  try {
    const [delivery, settings] = await Promise.all([quoteDelivery(parsed.data), getStoreSettings()]);
    let discountRule = null;
    let discountError: string | null = null;
    if (cart.discountCode) {
      const resolved = await resolveDiscount(cart.discountCode, { subtotalPesewas: view.subtotalPesewas });
      if (resolved.ok) discountRule = resolved.rule;
      else discountError = resolved.reason;
    }
    const totals = computeTotals({
      lines: view.lines,
      discount: discountRule,
      deliveryFeePesewas: delivery.feePesewas,
      freeDeliveryThresholdPesewas: delivery.method === "PICKUP" ? null : settings.freeDeliveryThresholdPesewas,
      tax: { enabled: settings.taxEnabled, ratePercent: settings.taxRate, inclusive: settings.taxInclusive },
    });
    return {
      ok: true,
      quote: { lines: view.lines, totals, delivery, discountCode: discountRule?.code ?? null, discountError },
    };
  } catch (error) {
    if (error instanceof CheckoutError) return { ok: false, error: error.message };
    logger.error("quoteCheckout failed", describeError(error));
    return { ok: false, error: "We couldn't calculate your total. Please try again." };
  }
}

export type PlaceOrderResult =
  | { ok: true; redirectUrl: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

async function setOrderAccessCookie(orderNumber: string, token: string) {
  (await cookies()).set(orderAccessCookieName(orderNumber), token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

/**
 * Creates the order (reserving stock) and hands the customer to Paystack.
 * All amounts are recomputed server-side; the client sends only its details.
 */
export async function placeOrder(raw: CheckoutInput): Promise<PlaceOrderResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Please check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }

  const limit = await rateLimit({ scope: "checkout", identifier: await getClientIp(), limit: 12, windowSeconds: 600 });
  if (!limit.ok) return { ok: false, error: "Too many checkout attempts. Please wait a few minutes and try again." };

  const [user, cart] = await Promise.all([getSessionUser(), findCurrentCart()]);
  if (!cart || cart.items.length === 0) return { ok: false, error: "Your bag is empty." };

  const view = await buildCartView(cart);
  if (view.hasIssues) return { ok: false, error: "Some items in your bag need attention. Please review your bag." };
  if (!isPaystackConfigured() && view.subtotalPesewas > 0) {
    return { ok: false, error: new PaystackNotConfiguredError().message };
  }

  let created: Awaited<ReturnType<typeof createOrderFromCart>>;
  try {
    created = await createOrderFromCart(parsed.data, { cartId: cart.id, userId: user?.id ?? null });
  } catch (error) {
    if (error instanceof CheckoutError) return { ok: false, error: error.message };
    logger.error("Order creation failed", describeError(error));
    return { ok: false, error: "We couldn't place your order. You have not been charged — please try again." };
  }

  if (created.accessToken) await setOrderAccessCookie(created.orderNumber, created.accessToken);

  if (user && parsed.data.saveAddress && parsed.data.delivery.deliveryMethod === "DELIVERY") {
    await saveCheckoutAddress(user.id, parsed.data).catch((error: unknown) =>
      logger.warn("Saving checkout address failed", describeError(error)),
    );
  }

  const confirmationUrl = `/order-confirmation/${created.orderNumber}`;
  if (created.totalPesewas === 0) return { ok: true, redirectUrl: confirmationUrl };

  try {
    return { ok: true, redirectUrl: await startPayment(created.orderId) };
  } catch (error) {
    logger.error("Payment initialisation failed", { orderNumber: created.orderNumber, ...describeError(error) });
    if (!created.existing) {
      await cancelOrder(created.orderId, { reason: "Payment could not be started." });
    }
    const message =
      error instanceof PaystackRequestError || error instanceof PaystackNotConfiguredError || error instanceof CheckoutError
        ? error.message
        : "We couldn't start the payment. You have not been charged — please try again.";
    return { ok: false, error: message };
  }
}

async function saveCheckoutAddress(userId: string, data: z.output<typeof checkoutSchema>) {
  const existingCount = await db.address.count({ where: { userId } });
  const { contact, delivery } = data;
  const duplicate = await db.address.findFirst({
    where: { userId, addressLine: delivery.addressLine ?? "", city: delivery.city ?? "", region: delivery.region ?? "" },
  });
  if (duplicate || !delivery.region || !delivery.city || !delivery.addressLine) return;
  await db.address.create({
    data: {
      userId,
      firstName: contact.firstName,
      lastName: contact.lastName,
      phone: contact.phone,
      region: delivery.region,
      city: delivery.city,
      addressLine: delivery.addressLine,
      instructions: delivery.instructions || null,
      isDefault: existingCount === 0,
    },
  });
}

const orderNumberSchema = z.string().trim().toUpperCase().max(24);

export type PaymentStatusResult = { status: "paid" | "pending" | "failed" | "cancelled" | "not-found"; message?: string };

/** Re-checks a pending payment with Paystack (used by the confirmation page). */
export async function checkPaymentStatus(orderNumberInput: string): Promise<PaymentStatusResult> {
  const orderNumber = orderNumberSchema.safeParse(orderNumberInput);
  if (!orderNumber.success) return { status: "not-found" };
  const order = await getAccessibleOrder(orderNumber.data);
  if (!order) return { status: "not-found" };
  if (order.paymentStatus === "PAID") return { status: "paid" };
  if (order.status === "CANCELLED") return { status: "cancelled" };

  const pending = order.payments.find((payment) => payment.status === "INITIALIZED");
  if (!pending) return { status: order.paymentStatus === "FAILED" ? "failed" : "pending" };
  try {
    const outcome = await confirmPayment(pending.reference);
    if (outcome.status === "paid" || outcome.status === "already-paid") return { status: "paid" };
    if (outcome.status === "failed") return { status: "failed", message: outcome.message };
    if (outcome.status === "mismatch") return { status: "failed", message: "We couldn't verify this payment. Please contact us." };
    return { status: "pending" };
  } catch (error) {
    logger.warn("Payment status check failed", { orderNumber: order.orderNumber, ...describeError(error) });
    return { status: "pending" };
  }
}

/** Lets a customer retry payment for an order that is still awaiting payment. */
export async function retryPayment(orderNumberInput: string): Promise<PlaceOrderResult> {
  const orderNumber = orderNumberSchema.safeParse(orderNumberInput);
  if (!orderNumber.success) return { ok: false, error: "Order not found." };
  const order = await getAccessibleOrder(orderNumber.data);
  if (!order) return { ok: false, error: "Order not found." };

  const limit = await rateLimit({ scope: "retry-payment", identifier: order.id, limit: 8, windowSeconds: 600 });
  if (!limit.ok) return { ok: false, error: "Too many attempts. Please wait a few minutes." };

  try {
    return { ok: true, redirectUrl: await startPayment(order.id) };
  } catch (error) {
    const message =
      error instanceof CheckoutError || error instanceof PaystackRequestError || error instanceof PaystackNotConfiguredError
        ? error.message
        : "We couldn't restart the payment. Please try again.";
    return { ok: false, error: message };
  }
}

const lookupSchema = z.object({
  orderNumber: orderNumberSchema,
  email: z.string().trim().toLowerCase().max(254),
});

export type LookupState = { status: "idle" } | { status: "error"; message: string };

/**
 * Guest order lookup: order number + the email used at checkout. On a match
 * the visitor receives a fresh access cookie for that order.
 */
export async function lookupOrder(_prev: LookupState, formData: FormData): Promise<LookupState> {
  const parsed = lookupSchema.safeParse({ orderNumber: formData.get("orderNumber"), email: formData.get("email") });
  const genericError: LookupState = {
    status: "error",
    message: "We couldn't find an order with those details. Check the order number and email from your confirmation.",
  };
  if (!parsed.success) return genericError;

  const limit = await rateLimit({ scope: "order-lookup", identifier: await getClientIp(), limit: 10, windowSeconds: 900 });
  if (!limit.ok) return { status: "error", message: "Too many attempts. Please try again later." };

  const order = await db.order.findUnique({
    where: { orderNumber: parsed.data.orderNumber },
    select: { id: true, orderNumber: true, email: true },
  });
  if (!order || order.email !== parsed.data.email) return genericError;

  const { generateToken, hashToken } = await import("@/lib/security/tokens");
  const token = generateToken();
  await db.order.update({ where: { id: order.id }, data: { accessTokenHash: hashToken(token) } });
  await setOrderAccessCookie(order.orderNumber, token);
  redirect(`/order-confirmation/${order.orderNumber}`);
}
