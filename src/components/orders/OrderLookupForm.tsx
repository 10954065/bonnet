"use client";

import { useActionState } from "react";

import { FormField, authInputClass } from "@/components/account/AuthForms";
import { Button } from "@/components/ui/Button";
import { lookupOrder, type LookupState } from "@/lib/checkout/actions";

const initial: LookupState = { status: "idle" };

export function OrderLookupForm({ defaultOrderNumber }: { defaultOrderNumber: string }) {
  const [state, action, pending] = useActionState(lookupOrder, initial);
  return (
    <form action={action} className="space-y-5" noValidate>
      {state.status === "error" ? (
        <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">
          {state.message}
        </p>
      ) : null}
      <FormField label="Order number" name="orderNumber">
        <input
          id="orderNumber"
          name="orderNumber"
          defaultValue={defaultOrderNumber}
          placeholder="MHM-XXXXXXXX"
          autoCapitalize="characters"
          required
          className={`${authInputClass} uppercase`}
        />
      </FormField>
      <FormField label="Email" name="email">
        <input id="email" name="email" type="email" autoComplete="email" required className={authInputClass} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Looking…" : "View order"}
      </Button>
    </form>
  );
}
