import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { Reveal } from "@/components/motion/Reveal";
import { OrderSummary } from "@/components/orders/OrderSummary";
import { PaymentPending, RetryPaymentButton } from "@/components/orders/PaymentStatus";
import { ButtonLink } from "@/components/ui/Button";
import { getStoreSettings } from "@/lib/content/queries";
import { getAccessibleOrder } from "@/lib/orders/access";
import { whatsappLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Your order",
  robots: { index: false, follow: false },
};

/** Orders are private and never prerendered; one placeholder lets the shared shell prerender (real numbers render on demand). */
export function generateStaticParams() {
  return [{ orderNumber: "MHM-PREVIEW0" }];
}

async function Confirmation({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  const [order, settings] = await Promise.all([getAccessibleOrder(decodeURIComponent(orderNumber)), getStoreSettings()]);

  if (!order) {
    return (
      <div className="mx-auto max-w-xl py-20 text-center">
        <p className="eyebrow text-muted">Order</p>
        <h1 className="mt-4 font-serif text-4xl font-light">We couldn&apos;t open this order here.</h1>
        <p className="mt-5 text-espresso/80">
          For your privacy, orders can only be viewed on the device used to place them, or after confirming the email address on the order.
        </p>
        <ButtonLink href={`/order-lookup?order=${encodeURIComponent(orderNumber)}`} size="lg" className="mt-10">
          Find my order
        </ButtonLink>
      </div>
    );
  }

  const paid = order.paymentStatus === "PAID";
  const cancelled = order.status === "CANCELLED";
  const firstName = order.firstName || "there";
  const help = whatsappLink(settings.whatsappNumber, `Hello ${settings.storeName}, I have a question about order ${order.orderNumber}.`);

  let heading = `Thank you, ${firstName}.`;
  let intro = "Your order is confirmed and our atelier is preparing it with care. A confirmation has been sent to your email.";
  if (cancelled) {
    heading = "This order was cancelled.";
    intro = order.paymentStatus === "REFUNDED" ? "Your payment has been refunded." : "No payment was taken for this order. Your bag is still saved if you'd like to try again.";
  } else if (!paid) {
    heading = "Almost there.";
    intro = "Your order is reserved. We're waiting for Paystack to confirm your payment.";
  }

  return (
    <div>
      <header className="mx-auto max-w-2xl text-center">
        <Reveal>
          <p className="eyebrow flex items-center justify-center gap-3 text-muted">
            <span aria-hidden="true" className="h-px w-8 bg-gold" />
            Order {order.orderNumber}
            <span aria-hidden="true" className="h-px w-8 bg-gold" />
          </p>
        </Reveal>
        <Reveal delay={0.1}>
          <h1 className="mt-6 font-serif text-headline font-light" data-testid="order-heading">
            {heading}
          </h1>
        </Reveal>
        <Reveal delay={0.2}>
          <p className="mx-auto mt-6 max-w-xl leading-relaxed text-espresso/80">{intro}</p>
        </Reveal>
        <div className="mt-10 flex justify-center">
          {!paid && !cancelled ? (
            order.payments.some((payment) => payment.status === "INITIALIZED") ? (
              <PaymentPending orderNumber={order.orderNumber} />
            ) : (
              <RetryPaymentButton orderNumber={order.orderNumber} />
            )
          ) : null}
          {cancelled ? <ButtonLink href="/cart">Return to your bag</ButtonLink> : null}
        </div>
      </header>

      <div className="mt-20 border-t border-line pt-14">
        <OrderSummary order={order} />
      </div>

      <div className="mt-16 flex flex-col items-center gap-4 text-center text-sm text-muted">
        {help ? (
          <p>
            Questions about your order?{" "}
            <a href={help} target="_blank" rel="noopener noreferrer" className="link-underline-static text-espresso">
              Message us on WhatsApp
            </a>
          </p>
        ) : null}
        <Link href="/shop" className="link-underline-static text-espresso">
          Continue shopping
        </Link>
      </div>
    </div>
  );
}

export default function OrderConfirmationPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  return (
    <div className="container-luxe pb-24 pt-16 lg:pb-36 lg:pt-24">
      <Suspense
        fallback={
          <div className="mx-auto max-w-xl space-y-4 py-10" aria-busy="true">
            <div className="skeleton mx-auto h-4 w-40" />
            <div className="skeleton mx-auto h-14 w-3/4" />
            <div className="skeleton mx-auto h-4 w-2/3" />
          </div>
        }
      >
        <Confirmation params={params} />
      </Suspense>
    </div>
  );
}
