import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/editorial/PolicyPage";
import { getStoreSettings } from "@/lib/content/queries";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The terms that apply when you shop with us.",
  alternates: { canonical: "/terms" },
};

export default async function TermsPage() {
  const settings = await getStoreSettings();

  return (
    <PolicyPage
      title="Terms & conditions"
      intro={`These terms apply to purchases made on the ${settings.storeName} website. By placing an order you agree to them.`}
      updated="3 December 2026"
      sections={[
        {
          heading: "Orders",
          body: (
            <p>
              An order is confirmed once payment has been successfully verified. We may cancel and fully refund an order if
              an item becomes unavailable or if we suspect fraud.
            </p>
          ),
        },
        {
          heading: "Prices and payment",
          body: (
            <p>
              Prices are shown in Ghanaian cedis (GH₵). The total shown at checkout — including any delivery fee and discount
              — is the amount charged. Payments are processed securely by Paystack.
            </p>
          ),
        },
        {
          heading: "Product information",
          body: (
            <p>
              We describe and photograph our products as accurately as possible. Colours may vary slightly between screens.
            </p>
          ),
        },
        {
          heading: "Delivery, returns and refunds",
          body: (
            <p>
              See our <Link href="/shipping">shipping & delivery</Link> and <Link href="/returns">returns & exchanges</Link>{" "}
              policies.
            </p>
          ),
        },
        {
          heading: "Discount codes",
          body: (
            <p>
              Discount codes are subject to their stated conditions, cannot be exchanged for cash and may be withdrawn at any
              time.
            </p>
          ),
        },
        {
          heading: "Contact",
          body: (
            <p>
              Questions about these terms? <Link href="/contact">Contact us</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
