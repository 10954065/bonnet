import type { Metadata } from "next";
import Link from "next/link";

import { PolicyPage } from "@/components/editorial/PolicyPage";
import { getStoreSettings } from "@/lib/content/queries";

export const metadata: Metadata = {
  title: "Returns & Exchanges",
  description: "How to return or exchange an item.",
  alternates: { canonical: "/returns" },
};

export default async function ReturnsPage() {
  const settings = await getStoreSettings();

  return (
    <PolicyPage
      title="Returns & exchanges"
      intro="We want you to love every piece. If something isn't right, here is how we can help."
      updated="3 December 2026"
      sections={[
        {
          heading: "Our approach",
          body: (
            <p>
              Because bonnets, scrunchies and pillowcases are worn close to the hair and skin, we can only accept returns of
              items that are unused, unwashed and in their original packaging. Please contact us within 7 days of delivery
              to request a return or exchange.
            </p>
          ),
        },
        {
          heading: "Personalised pieces",
          body: (
            <p>
              Bonnets made with a name are handmade to order just for you, so they can't be returned or exchanged unless they
              arrive faulty or the personalisation doesn't match your order. Please check the spelling in the studio before you
              add your design to the bag.
            </p>
          ),
        },
        {
          heading: "Damaged or incorrect items",
          body: (
            <p>
              If your order arrives damaged or you received the wrong item, contact us within 48 hours of delivery with your
              order number and a photo. We will arrange a replacement or a refund at no cost to you.
            </p>
          ),
        },
        {
          heading: "How to request a return",
          body: (
            <ul>
              <li>Message us on WhatsApp or email with your order number and the item(s) you would like to return.</li>
              <li>We will confirm whether the item is eligible and share return instructions.</li>
              <li>Once we receive and inspect the item, we will process your exchange or refund.</li>
            </ul>
          ),
        },
        {
          heading: "Refunds",
          body: (
            <p>
              Approved refunds are made to your original payment method through Paystack. Depending on your bank or mobile
              money provider, it can take several business days for the refund to appear.
            </p>
          ),
        },
        {
          heading: "Contact",
          body: (
            <p>
              Start a return from <Link href="/contact">our contact page</Link>
              {settings.contactEmail ? (
                <>
                  {" "}
                  or email <a href={`mailto:${settings.contactEmail}`}>{settings.contactEmail}</a>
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
