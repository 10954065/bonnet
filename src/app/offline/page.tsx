import type { Metadata } from "next";

import { Wordmark } from "@/components/ui/Wordmark";
import { RetryButton } from "@/components/pwa/RetryButton";
import { brand } from "@/config/brand";

export const metadata: Metadata = { title: "You're offline", robots: { index: false } };

/** Shown by the service worker when a page can't be reached without a connection. */
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-6 text-center text-espresso">
      <Wordmark name={brand.name} />
      <p className="eyebrow mt-14 text-taupe">No connection</p>
      <h1 className="mt-4 max-w-md font-serif text-4xl font-light leading-tight sm:text-5xl">You&rsquo;re offline for a moment.</h1>
      <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">
        Check your data or Wi-Fi, then try again. Your bag is saved and will be waiting for you.
      </p>
      <RetryButton />
    </main>
  );
}
