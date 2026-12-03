import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AccountSkeleton } from "@/components/account/AuthShell";
import { OrderSummary } from "@/components/orders/OrderSummary";
import { RetryPaymentButton } from "@/components/orders/PaymentStatus";
import { requireUser } from "@/lib/auth/guards";
import { getAccessibleOrder } from "@/lib/orders/access";

export const metadata: Metadata = { title: "Order details" };

/** Orders are private and never prerendered; one placeholder lets the shared shell prerender (real numbers render on demand). */
export function generateStaticParams() {
  return [{ orderNumber: "MHM-PREVIEW0" }];
}

async function OrderDetail({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const user = await requireUser(`/account/orders/${encodeURIComponent(orderNumber)}`);
  const order = await getAccessibleOrder(decodeURIComponent(orderNumber));
  if (!order || order.userId !== user.id) notFound();

  const awaitingPayment = order.paymentStatus !== "PAID" && order.status !== "CANCELLED";
  return (
    <div>
      <Link href="/account/orders" className="link-underline-static text-sm text-muted">
        ← All orders
      </Link>
      <h1 className="mt-6 font-serif text-5xl font-light">{order.orderNumber}</h1>
      {awaitingPayment ? (
        <div className="mt-6 flex flex-wrap items-center gap-5 border border-gold/40 bg-champagne/40 p-5">
          <p className="text-sm">This order is waiting for payment.</p>
          <RetryPaymentButton orderNumber={order.orderNumber} />
        </div>
      ) : null}
      <div className="mt-12">
        <OrderSummary order={order} />
      </div>
    </div>
  );
}

export default function AccountOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}
