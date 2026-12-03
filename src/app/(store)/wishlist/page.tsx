import type { Metadata } from "next";

import { PageIntro } from "@/components/editorial/PageIntro";
import { WishlistView } from "@/components/wishlist/WishlistView";

export const metadata: Metadata = {
  title: "Wishlist",
  robots: { index: false, follow: true },
};

export default function WishlistPage() {
  return (
    <div className="container-luxe pb-24 pt-12 lg:pb-36 lg:pt-16">
      <PageIntro eyebrow="Saved for later" title="Your wishlist" />
      <div className="mt-12">
        <WishlistView />
      </div>
    </div>
  );
}
