"use client";

import { Button } from "@/components/ui/Button";

/** Reloads the page the shopper was trying to open, through the network. */
export function RetryButton() {
  return (
    <Button className="mt-10" onClick={() => window.location.reload()}>
      Try again
    </Button>
  );
}
