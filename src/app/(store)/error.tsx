"use client";

import { useEffect } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";

/** Friendly error boundary for storefront routes. Never exposes error details to visitors. */
export default function StoreError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;

  return (
    <div className="container-luxe flex min-h-[60svh] flex-col items-center justify-center py-24 text-center">
      <p className="eyebrow text-muted">Something went wrong</p>
      <h1 className="mt-6 font-serif text-headline font-light italic">A small interruption.</h1>
      <p className="mt-6 max-w-md text-espresso/75">
        We couldn&apos;t load this page just now. Please try again — if it keeps happening, contact us and we&apos;ll help.
      </p>
      {digest ? <p className="mt-4 text-xs text-muted">Reference: {digest}</p> : null}
      <div className="mt-10 flex flex-col items-center gap-6 sm:flex-row">
        <Button onClick={() => retry()}>Try again</Button>
        <ButtonLink href="/" variant="link">
          Return home
        </ButtonLink>
      </div>
    </div>
  );
}
