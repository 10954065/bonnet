import type { Metadata } from "next";
import { Suspense } from "react";

import { OrderLookupForm } from "@/components/orders/OrderLookupForm";
import { PageIntro } from "@/components/editorial/PageIntro";

export const metadata: Metadata = {
  title: "Find your order",
  description: "View the status of an order using your order number and email address.",
  robots: { index: false, follow: true },
};

async function LookupFormWithParams({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const order = typeof params.order === "string" ? params.order.slice(0, 24).toUpperCase() : "";
  return <OrderLookupForm defaultOrderNumber={order} />;
}

export default function OrderLookupPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <div className="container-luxe pb-24 pt-12 lg:pb-36 lg:pt-16">
      <PageIntro
        eyebrow="Order status"
        title="Find your order"
        intro="Enter your order number and the email address you used at checkout. Your order number is in your confirmation email."
      />
      <div className="mt-12 max-w-md">
        <Suspense fallback={<OrderLookupForm defaultOrderNumber="" />}>
          <LookupFormWithParams searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
