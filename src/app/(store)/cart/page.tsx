import type { Metadata } from "next";

import { CartPageView } from "@/components/cart/CartPageView";
import { PageIntro } from "@/components/editorial/PageIntro";

export const metadata: Metadata = {
  title: "Your Bag",
  robots: { index: false, follow: true },
};

export default function CartPage() {
  return (
    <div className="container-luxe pb-24 pt-14 lg:pb-36 lg:pt-20">
      <PageIntro eyebrow="Shopping bag" title="Your bag" />
      <CartPageView />
    </div>
  );
}
