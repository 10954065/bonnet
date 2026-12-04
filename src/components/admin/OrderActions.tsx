"use client";

import { useActionState } from "react";

import { AdminField, FormNotice, adminButton, adminButtonDanger, adminButtonGhost, adminInput, adminTextarea } from "@/components/admin/ui";
import { IDLE } from "@/lib/admin/form";
import { advanceOrder, cancelOrderAsAdmin, markOrderRefunded, saveOrderNotes } from "@/lib/admin/order-actions";

type Props = {
  orderId: string;
  status: string;
  paymentStatus: string;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
};

export function FulfilmentForm({ orderId, status, paymentStatus, carrier, trackingNumber, trackingUrl }: Props) {
  const [state, action, pending] = useActionState(advanceOrder, IDLE);
  const error = (key: string) => (state.status === "error" ? state.fieldErrors?.[key] : undefined);

  if (paymentStatus !== "PAID" || !["PAID", "PROCESSING", "SHIPPED"].includes(status)) {
    return <p className="text-sm text-muted">{paymentStatus === "PAID" ? "This order is complete." : "Fulfilment opens once the order is paid."}</p>;
  }

  return (
    <div className="space-y-5">
      <FormNotice state={state} />
      {status === "PAID" ? (
        <form action={action}>
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="step" value="PROCESSING" />
          <button type="submit" className={adminButtonGhost} disabled={pending}>
            Start making this order
          </button>
        </form>
      ) : null}

      {status === "PAID" || status === "PROCESSING" ? (
        <form action={action} className="space-y-4 border-t border-line pt-5">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="step" value="SHIPPED" />
          <div className="grid gap-4 sm:grid-cols-2">
            <AdminField label="Carrier / rider" htmlFor="carrier" error={error("carrier")}>
              <input id="carrier" name="carrier" defaultValue={carrier ?? ""} placeholder="e.g. Bolt, VIP Bus, Ghana Post" className={adminInput} />
            </AdminField>
            <AdminField label="Tracking number" htmlFor="trackingNumber" error={error("trackingNumber")}>
              <input id="trackingNumber" name="trackingNumber" defaultValue={trackingNumber ?? ""} className={adminInput} />
            </AdminField>
          </div>
          <AdminField label="Tracking link (optional)" htmlFor="trackingUrl" error={error("trackingUrl")}>
            <input id="trackingUrl" name="trackingUrl" type="url" defaultValue={trackingUrl ?? ""} placeholder="https://" className={adminInput} />
          </AdminField>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="notify" defaultChecked className="size-4 accent-espresso" />
            Email the customer that it&apos;s on the way
          </label>
          <button type="submit" className={adminButton} disabled={pending}>
            {pending ? "Saving…" : "Mark as shipped"}
          </button>
        </form>
      ) : null}

      {status === "SHIPPED" ? (
        <form action={action}>
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="step" value="DELIVERED" />
          <button type="submit" className={adminButton} disabled={pending}>
            {pending ? "Saving…" : "Mark as delivered"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function NotesForm({ orderId, notes }: { orderId: string; notes: string | null }) {
  const [state, action, pending] = useActionState(saveOrderNotes, IDLE);
  return (
    <form action={action} className="space-y-3">
      <FormNotice state={state} />
      <input type="hidden" name="orderId" value={orderId} />
      <textarea name="adminNotes" defaultValue={notes ?? ""} aria-label="Internal notes" placeholder="Only visible to the team." className={adminTextarea} />
      <button type="submit" className={adminButtonGhost} disabled={pending}>
        {pending ? "Saving…" : "Save notes"}
      </button>
    </form>
  );
}

export function CancelRefundForms({ orderId, status, paymentStatus }: { orderId: string; status: string; paymentStatus: string }) {
  const [cancelState, cancelAction, cancelling] = useActionState(cancelOrderAsAdmin, IDLE);
  const [refundState, refundAction, refunding] = useActionState(markOrderRefunded, IDLE);
  const canCancel = ["PENDING_PAYMENT", "PAID", "PROCESSING"].includes(status);
  const canRefund = paymentStatus === "PAID" && (status === "CANCELLED" || status === "DELIVERED" || status === "SHIPPED");

  if (!canCancel && !canRefund) return <p className="text-sm text-muted">No further actions.</p>;

  return (
    <div className="space-y-5">
      {canCancel ? (
        <form
          action={cancelAction}
          className="space-y-3"
          onSubmit={(event) => {
            if (!window.confirm("Cancel this order? Stock will be returned.")) event.preventDefault();
          }}
        >
          <FormNotice state={cancelState} />
          <input type="hidden" name="orderId" value={orderId} />
          <AdminField label="Reason" htmlFor="reason" error={cancelState.status === "error" ? cancelState.fieldErrors?.reason : undefined}>
            <input id="reason" name="reason" placeholder="e.g. Customer asked to cancel" className={adminInput} />
          </AdminField>
          <button type="submit" className={adminButtonDanger} disabled={cancelling}>
            {cancelling ? "Cancelling…" : "Cancel order"}
          </button>
        </form>
      ) : null}
      {canRefund ? (
        <form action={refundAction} className="space-y-3 border-t border-line pt-5">
          <FormNotice state={refundState} />
          <p className="text-xs leading-relaxed text-muted">
            Refunds are issued from your Paystack dashboard (Transactions → this payment → Refund). Once done, record it here.
          </p>
          <input type="hidden" name="orderId" value={orderId} />
          <button type="submit" className={adminButtonGhost} disabled={refunding}>
            {refunding ? "Saving…" : "Mark as refunded"}
          </button>
        </form>
      ) : null}
    </div>
  );
}

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className={adminButtonGhost}>
      Print packing slip
    </button>
  );
}
