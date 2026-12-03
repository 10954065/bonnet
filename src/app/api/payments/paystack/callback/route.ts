import { NextResponse, type NextRequest } from "next/server";

import { db } from "@/lib/db";
import { describeError, logger } from "@/lib/logger";
import { confirmPayment } from "@/lib/orders/service";

/**
 * Paystack redirects the customer here after checkout. The redirect itself is
 * never trusted: the payment is verified server-to-server before anything is
 * marked paid. The customer always lands on their order page, which shows the
 * verified state (and keeps checking if Paystack is still processing).
 */
export async function GET(request: NextRequest) {
  const reference = request.nextUrl.searchParams.get("reference") ?? request.nextUrl.searchParams.get("trxref");
  const fallback = new URL("/cart", request.nextUrl.origin);
  if (!reference || reference.length > 100) return NextResponse.redirect(fallback);

  const payment = await db.payment.findUnique({
    where: { reference },
    select: { order: { select: { orderNumber: true } } },
  });
  if (!payment) return NextResponse.redirect(fallback);

  try {
    await confirmPayment(reference);
  } catch (error) {
    // Verification can be retried from the confirmation page and by the webhook.
    logger.warn("Payment verification on callback failed", { reference, ...describeError(error) });
  }
  return NextResponse.redirect(new URL(`/order-confirmation/${payment.order.orderNumber}`, request.nextUrl.origin));
}
