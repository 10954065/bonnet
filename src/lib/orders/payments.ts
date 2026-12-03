import "server-only";

import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { toPesewas } from "@/lib/money";
import { initializeTransaction } from "@/lib/payments/paystack";
import { generatePaymentReference } from "@/lib/security/tokens";

import { CheckoutError } from "./service";

const REUSE_WINDOW_MS = 20 * 60 * 1000;

/**
 * Starts (or resumes) a Paystack payment for an unpaid order and returns the
 * hosted checkout URL. The amount always comes from the stored order total.
 */
export async function startPayment(orderId: string): Promise<string> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payments: { where: { status: "INITIALIZED" }, orderBy: { createdAt: "desc" }, take: 1 } },
  });
  if (!order) throw new CheckoutError("We couldn't find that order.");
  if (order.status !== "PENDING_PAYMENT") throw new CheckoutError("This order can no longer be paid online.");
  if (order.reservationExpiresAt && order.reservationExpiresAt.getTime() < Date.now()) {
    throw new CheckoutError("This order's reservation has expired. Please place a new order.");
  }

  const amount = toPesewas(order.total);
  const recent = order.payments[0];
  if (recent?.authorizationUrl && recent.amount === amount && Date.now() - recent.createdAt.getTime() < REUSE_WINDOW_MS) {
    return recent.authorizationUrl;
  }

  const reference = generatePaymentReference(order.orderNumber);
  const transaction = await initializeTransaction({
    email: order.email,
    amountPesewas: amount,
    reference,
    callbackUrl: `${siteUrl()}/api/payments/paystack/callback`,
    metadata: { orderId: order.id, orderNumber: order.orderNumber },
  });

  await db.payment.create({
    data: {
      orderId: order.id,
      reference: transaction.reference,
      amount,
      currency: order.currency,
      accessCode: transaction.access_code,
      authorizationUrl: transaction.authorization_url,
    },
  });
  await db.order.update({ where: { id: order.id }, data: { paymentStatus: "PENDING" } });
  return transaction.authorization_url;
}
