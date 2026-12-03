import { createHash } from "node:crypto";

import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { db } from "@/lib/db";
import { describeError, logger } from "@/lib/logger";
import { confirmPayment } from "@/lib/orders/service";
import { isValidWebhookSignature } from "@/lib/payments/paystack";

const eventSchema = z.object({
  event: z.string(),
  data: z.looseObject({ reference: z.string().optional(), id: z.union([z.number(), z.string()]).optional() }),
});

/**
 * Paystack webhook. Authenticated by HMAC-SHA512 signature; processing is
 * idempotent (duplicates are acknowledged without side effects). Payment is
 * re-verified with Paystack's API before an order is marked paid.
 */
export async function POST(request: NextRequest) {
  const raw = await request.text();
  if (raw.length > 100_000) return NextResponse.json({ error: "Payload too large" }, { status: 413 });

  if (!isValidWebhookSignature(raw, request.headers.get("x-paystack-signature"))) {
    logger.warn("Rejected Paystack webhook with invalid signature");
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let payload: z.infer<typeof eventSchema>;
  try {
    payload = eventSchema.parse(JSON.parse(raw));
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const eventKey = `paystack:${payload.event}:${payload.data.id ?? createHash("sha256").update(raw).digest("hex")}`;
  const seen = await db.webhookEvent.findUnique({ where: { eventKey }, select: { id: true } });
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  try {
    if (payload.event === "charge.success" && payload.data.reference) {
      await confirmPayment(payload.data.reference);
    }
    await db.webhookEvent
      .create({ data: { provider: "paystack", eventKey, eventType: payload.event, reference: payload.data.reference ?? null } })
      .catch(() => undefined); // a concurrent delivery already recorded it
    return NextResponse.json({ received: true });
  } catch (error) {
    logger.error("Paystack webhook processing failed", { event: payload.event, ...describeError(error) });
    // Non-2xx tells Paystack to retry later.
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
