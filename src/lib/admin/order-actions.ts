"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { invalid, optionalText, read, type AdminFormState } from "@/lib/admin/form";
import { db } from "@/lib/db";
import { sendOrderShippedEmail } from "@/lib/email/order-emails";
import { describeError, logger } from "@/lib/logger";
import { cancelOrder } from "@/lib/orders/service";

const idSchema = z.string().trim().min(1).max(40);

function refresh(orderNumber: string) {
  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/production");
  revalidatePath("/admin");
}

const trackingUrl = z
  .string()
  .trim()
  .max(500)
  .refine((value) => value === "" || /^https:\/\/[^\s]+$/i.test(value), "Tracking links must start with https://")
  .transform((value) => (value === "" ? null : value));

const fulfilmentSchema = z.object({
  orderId: idSchema,
  step: z.enum(["PROCESSING", "SHIPPED", "DELIVERED"]),
  carrier: optionalText(80),
  trackingNumber: optionalText(120),
  trackingUrl,
  notify: z.enum(["on", ""]).optional(),
});

/** Which fulfilment step may follow which status. */
const NEXT_STEP: Record<string, ("PROCESSING" | "SHIPPED" | "DELIVERED")[]> = {
  PAID: ["PROCESSING", "SHIPPED"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
};

/** Moves a paid order through making → shipped → delivered. */
export async function advanceOrder(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const parsed = fulfilmentSchema.safeParse({
    orderId: read(formData, "orderId"),
    step: read(formData, "step"),
    carrier: read(formData, "carrier"),
    trackingNumber: read(formData, "trackingNumber"),
    trackingUrl: read(formData, "trackingUrl"),
    notify: read(formData, "notify"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { orderId, step } = parsed.data;

  const order = await db.order.findUnique({ where: { id: orderId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true } });
  if (!order) return { status: "error", message: "Order not found." };
  if (order.paymentStatus !== "PAID" || !NEXT_STEP[order.status]?.includes(step)) {
    return { status: "error", message: `An order that is ${order.status.toLowerCase().replace("_", " ")} can't be marked ${step.toLowerCase()}.` };
  }

  const now = new Date();
  const updated = await db.order.updateMany({
    where: { id: order.id, status: order.status },
    data: {
      status: step,
      ...(step === "SHIPPED"
        ? { shippedAt: now, carrier: parsed.data.carrier, trackingNumber: parsed.data.trackingNumber, trackingUrl: parsed.data.trackingUrl }
        : {}),
      ...(step === "DELIVERED" ? { deliveredAt: now } : {}),
    },
  });
  if (updated.count !== 1) return { status: "error", message: "This order was just updated by someone else. Please refresh." };

  if (step === "SHIPPED" && parsed.data.notify === "on") {
    after(async () => {
      await sendOrderShippedEmail(order.id).catch((error: unknown) => logger.warn("Shipped email failed", describeError(error)));
    });
  }
  await logActivity({ user: auth.user, action: `order.${step.toLowerCase()}`, entityType: "Order", entityId: order.id, summary: `${order.orderNumber} marked ${step.toLowerCase()}` });
  refresh(order.orderNumber);
  return { status: "success", message: step === "SHIPPED" && parsed.data.notify === "on" ? "Marked shipped — the customer has been emailed." : `Order marked ${step.toLowerCase()}.` };
}

const notesSchema = z.object({ orderId: idSchema, adminNotes: optionalText(4000) });

export async function saveOrderNotes(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const parsed = notesSchema.safeParse({ orderId: read(formData, "orderId"), adminNotes: read(formData, "adminNotes") });
  if (!parsed.success) return invalid(parsed.error);
  const order = await db.order.update({ where: { id: parsed.data.orderId }, data: { adminNotes: parsed.data.adminNotes }, select: { orderNumber: true } });
  await logActivity({ user: auth.user, action: "order.notes", entityType: "Order", entityId: parsed.data.orderId, summary: `Notes updated on ${order.orderNumber}` });
  refresh(order.orderNumber);
  return { status: "success", message: "Notes saved." };
}

const cancelSchema = z.object({ orderId: idSchema, reason: z.string().trim().min(3, "Give a short reason.").max(300) });

/** Cancels an unpaid or not-yet-shipped order, returning stock and any discount use. */
export async function cancelOrderAsAdmin(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const parsed = cancelSchema.safeParse({ orderId: read(formData, "orderId"), reason: read(formData, "reason") });
  if (!parsed.success) return invalid(parsed.error);

  const order = await db.order.findUnique({ where: { id: parsed.data.orderId }, select: { orderNumber: true, paymentStatus: true } });
  if (!order) return { status: "error", message: "Order not found." };
  const cancelled = await cancelOrder(parsed.data.orderId, {
    reason: `Cancelled by ${auth.user.email}: ${parsed.data.reason}`,
    allowedStatuses: ["PENDING_PAYMENT", "PAID", "PROCESSING"],
  });
  if (!cancelled) return { status: "error", message: "Only orders that haven't shipped can be cancelled." };

  await logActivity({ user: auth.user, action: "order.cancel", entityType: "Order", entityId: parsed.data.orderId, summary: `${order.orderNumber} cancelled: ${parsed.data.reason}` });
  refresh(order.orderNumber);
  return {
    status: "success",
    message:
      order.paymentStatus === "PAID"
        ? "Order cancelled and stock returned. Refund the payment in your Paystack dashboard, then mark it refunded here."
        : "Order cancelled and stock returned.",
  };
}

/** Records that a refund was issued in Paystack (refunds themselves happen in the Paystack dashboard). */
export async function markOrderRefunded(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;
  const orderId = idSchema.safeParse(read(formData, "orderId"));
  if (!orderId.success) return { status: "error", message: "Order not found." };

  const order = await db.order.findUnique({ where: { id: orderId.data }, select: { id: true, orderNumber: true, paymentStatus: true, status: true } });
  if (!order || order.paymentStatus !== "PAID") return { status: "error", message: "Only paid orders can be marked refunded." };

  await db.order.update({
    where: { id: order.id },
    data: { paymentStatus: "REFUNDED", status: order.status === "CANCELLED" ? "CANCELLED" : "REFUNDED", refundedAt: new Date() },
  });
  await logActivity({ user: auth.user, action: "order.refund", entityType: "Order", entityId: order.id, summary: `${order.orderNumber} marked refunded` });
  refresh(order.orderNumber);
  return { status: "success", message: "Marked as refunded." };
}
