"use client";

import { useActionState } from "react";

import { Button, ButtonLink } from "@/components/ui/Button";
import { unsubscribeFromNewsletter, type UnsubscribeState } from "@/lib/newsletter/actions";

const initialState: UnsubscribeState = { status: "idle" };

/**
 * Unsubscribing requires an explicit click (a POST), so email link scanners
 * that pre-fetch URLs cannot unsubscribe people by accident.
 */
export function UnsubscribeForm({ token }: { token: string }) {
  const [state, formAction, isPending] = useActionState(unsubscribeFromNewsletter, initialState);

  if (state.status === "done") {
    return (
      <div role="status" className="space-y-6">
        <p className="font-serif text-2xl">You have been unsubscribed.</p>
        <ButtonLink href="/" variant="outline">
          Return home
        </ButtonLink>
      </div>
    );
  }

  if (!token || state.status === "invalid") {
    return (
      <p role="alert" className="text-danger">
        This unsubscribe link is invalid or has already been used. If you keep receiving emails, please contact us.
      </p>
    );
  }

  return (
    <form action={formAction}>
      <input type="hidden" name="token" value={token} />
      <Button type="submit" disabled={isPending}>
        {isPending ? "Unsubscribing…" : "Confirm unsubscribe"}
      </Button>
    </form>
  );
}
