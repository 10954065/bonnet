import type { Metadata } from "next";

import { ButtonLink } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";
import { brand } from "@/config/brand";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <main className="grain flex min-h-svh flex-1 flex-col items-center justify-center bg-night px-6 text-center text-cream">
      <div className="relative z-[2] flex flex-col items-center">
        <Wordmark name={brand.name} className="text-[2.2rem]" />
        <p className="eyebrow mt-16 text-gold">Error 404</p>
        <h1 className="mt-6 font-serif text-[clamp(2.6rem,1.6rem+4vw,5.5rem)] font-light italic leading-none">
          This page has slipped away.
        </h1>
        <p className="mt-6 max-w-md text-cream/75">The page you were looking for has moved or no longer exists.</p>
        <div className="mt-12 flex flex-col items-center gap-6 sm:flex-row sm:gap-10">
          <ButtonLink href="/shop" variant="light">
            Discover the collection
          </ButtonLink>
          <ButtonLink href="/" variant="link-light">
            Return home
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
