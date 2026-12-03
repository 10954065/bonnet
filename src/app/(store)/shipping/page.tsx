import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/editorial/PolicyPage";
import { getDeliveryZones, getStoreSettings } from "@/lib/content/queries";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Shipping & Delivery",
  description: "Delivery options, fees and timings for orders across Ghana.",
  alternates: { canonical: "/shipping" },
};

export default async function ShippingPage() {
  const [settings, zones] = await Promise.all([getStoreSettings(), getDeliveryZones()]);
  const local = zones.filter((zone) => zone.method === "LOCAL");
  const nationwide = zones.filter((zone) => zone.method === "NATIONWIDE");
  const fee = (list: typeof zones) =>
    list.length === 0 ? null : formatMoney(Math.min(...list.map((zone) => zone.feePesewas)), { compact: true });

  return (
    <PolicyPage
      title="Shipping & delivery"
      intro={`We deliver across Ghana. Delivery fees are calculated at checkout from your region, and you will see the full total before you pay.`}
      updated="3 December 2026"
      sections={[
        {
          heading: "Delivery options",
          body: (
            <ul>
              {local.length > 0 ? (
                <li>
                  <strong>Local delivery</strong> ({local.map((zone) => zone.region).join(", ")}) — from {fee(local)}
                  {local[0]?.etaLabel ? `, usually ${local[0].etaLabel.toLowerCase()}` : ""}.
                </li>
              ) : null}
              {nationwide.length > 0 ? (
                <li>
                  <strong>Nationwide delivery</strong> to all other regions — from {fee(nationwide)}
                  {nationwide[0]?.etaLabel ? `, usually ${nationwide[0].etaLabel.toLowerCase()}` : ""}.
                </li>
              ) : null}
              {settings.pickupEnabled ? (
                <li>
                  <strong>Pickup</strong> — free.{settings.pickupAddress ? ` ${settings.pickupAddress}` : ""}
                </li>
              ) : null}
            </ul>
          ),
        },
        {
          heading: "Complimentary delivery",
          body: settings.freeDeliveryThresholdPesewas ? (
            <p>
              Orders of {formatMoney(settings.freeDeliveryThresholdPesewas, { compact: true })} or more (after any discount)
              qualify for complimentary delivery. This is applied automatically at checkout.
            </p>
          ) : (
            <p>There is currently no complimentary delivery offer.</p>
          ),
        },
        {
          heading: "Processing times",
          body: (
            <p>
              Orders are prepared once payment is confirmed. Delivery timings are estimates and begin when your order is
              dispatched; we will contact you if anything affects your delivery.
            </p>
          ),
        },
        {
          heading: "Tracking your order",
          body: (
            <p>
              You will receive an email confirmation when your order is placed, and tracking details when it ships. You can
              also check your order status from <Link href="/account/orders">your account</Link> or the{" "}
              <Link href="/order-lookup">order lookup page</Link>.
            </p>
          ),
        },
        {
          heading: "Questions",
          body: (
            <p>
              Contact us any time on <Link href="/contact">our contact page</Link>
              {settings.contactEmail ? (
                <>
                  {" "}
                  or at <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>
                </>
              ) : null}
              .
            </p>
          ),
        },
      ]}
    />
  );
}
