"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/Button";
import { checkPaymentStatus, retryPayment } from "@/lib/checkout/actions";

const POLL_INTERVAL_MS = 4000;
const MAX_POLLS = 30;

/**
 * Shown while Paystack hasn't confirmed the payment yet. Polls the server
 * (which verifies with Paystack — never trusts the browser) and refreshes the
 * page once the order is paid.
 */
export function PaymentPending({ orderNumber }: { orderNumber: string }) {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "slow" | "failed">("checking");
  const [message, setMessage] = useState<string | null>(null);
  const polls = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      polls.current += 1;
      const result = await checkPaymentStatus(orderNumber).catch(() => ({ status: "pending" as const, message: undefined }));
      if (cancelled) return;
      if (result.status === "paid" || result.status === "cancelled") {
        router.refresh();
        return;
      }
      if (result.status === "failed") {
        setState("failed");
        setMessage(result.message ?? "The payment was not completed.");
        return;
      }
      if (polls.current >= MAX_POLLS) {
        setState("slow");
        return;
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    }

    timer = setTimeout(poll, 1200);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [orderNumber, router]);

  if (state === "failed") {
    return (
      <div className="space-y-5">
        <p role="alert" className="text-danger">
          {message}
        </p>
        <RetryPaymentButton orderNumber={orderNumber} />
      </div>
    );
  }

  return (
    <div className="space-y-5" aria-live="polite">
      <p className="flex items-center gap-3 text-espresso/85">
        <span aria-hidden="true" className="inline-block size-2 animate-pulse rounded-full bg-gold" />
        {state === "checking" ? "Confirming your payment with Paystack…" : "This is taking longer than usual."}
      </p>
      {state === "slow" ? (
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" onClick={() => router.refresh()}>
            Check again
          </Button>
          <RetryPaymentButton orderNumber={orderNumber} />
        </div>
      ) : null}
    </div>
  );
}

export function RetryPaymentButton({ orderNumber }: { orderNumber: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <Button
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await retryPayment(orderNumber);
            if (result.ok) window.location.assign(result.redirectUrl);
            else setError(result.error);
          })
        }
      >
        {pending ? "Opening Paystack…" : "Complete payment"}
      </Button>
      {error ? (
        <p role="alert" className="mt-3 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
