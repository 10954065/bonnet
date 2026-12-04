"use client";

import { useActionState } from "react";

import { AdminField, FormNotice, adminButton, adminButtonDanger, adminInput } from "@/components/admin/ui";
import { IDLE } from "@/lib/admin/form";
import { deleteDiscount, saveDiscount } from "@/lib/admin/discount-actions";

export interface DiscountValues {
  id?: string;
  code: string;
  description: string;
  type: "PERCENTAGE" | "FIXED";
  value: string;
  minSubtotal: string;
  maxUses: string;
  maxUsesPerCustomer: string;
  startsAt: string;
  expiresAt: string;
  isActive: boolean;
}

export function DiscountForm({ initial }: { initial: DiscountValues }) {
  const [state, action, pending] = useActionState(saveDiscount, IDLE);
  const [deleteState, deleteAction, deleting] = useActionState(deleteDiscount, IDLE);
  const error = (key: string) => (state.status === "error" ? state.fieldErrors?.[key] : undefined);
  const id = (name: string) => `${initial.id ?? "new"}-${name}`;

  return (
    <div className="space-y-4">
      <form action={action} className="space-y-4">
        <FormNotice state={state} />
        {initial.id ? <input type="hidden" name="id" value={initial.id} /> : null}
        <div className="grid gap-4 sm:grid-cols-3">
          <AdminField label="Code" htmlFor={id("code")} error={error("code")}>
            <input id={id("code")} name="code" defaultValue={initial.code} className={`${adminInput} uppercase`} />
          </AdminField>
          <AdminField label="Type" htmlFor={id("type")}>
            <select id={id("type")} name="type" defaultValue={initial.type} className={adminInput}>
              <option value="PERCENTAGE">Percentage off</option>
              <option value="FIXED">Fixed amount off (GH₵)</option>
            </select>
          </AdminField>
          <AdminField label="Value" htmlFor={id("value")} error={error("value")}>
            <input id={id("value")} name="value" defaultValue={initial.value} inputMode="decimal" className={adminInput} />
          </AdminField>
        </div>
        <AdminField label="Description (shown to customers)" htmlFor={id("description")} error={error("description")}>
          <input id={id("description")} name="description" defaultValue={initial.description} className={adminInput} />
        </AdminField>
        <div className="grid gap-4 sm:grid-cols-3">
          <AdminField label="Minimum spend (GH₵)" htmlFor={id("minSubtotal")} error={error("minSubtotal")}>
            <input id={id("minSubtotal")} name="minSubtotal" defaultValue={initial.minSubtotal} inputMode="decimal" placeholder="None" className={adminInput} />
          </AdminField>
          <AdminField label="Total uses" htmlFor={id("maxUses")} error={error("maxUses")}>
            <input id={id("maxUses")} name="maxUses" defaultValue={initial.maxUses} inputMode="numeric" placeholder="Unlimited" className={adminInput} />
          </AdminField>
          <AdminField label="Uses per customer" htmlFor={id("maxUsesPerCustomer")} error={error("maxUsesPerCustomer")}>
            <input id={id("maxUsesPerCustomer")} name="maxUsesPerCustomer" defaultValue={initial.maxUsesPerCustomer} inputMode="numeric" placeholder="Unlimited" className={adminInput} />
          </AdminField>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <AdminField label="Starts" htmlFor={id("startsAt")} error={error("startsAt")}>
            <input id={id("startsAt")} name="startsAt" type="date" defaultValue={initial.startsAt} className={adminInput} />
          </AdminField>
          <AdminField label="Ends" htmlFor={id("expiresAt")} error={error("expiresAt")}>
            <input id={id("expiresAt")} name="expiresAt" type="date" defaultValue={initial.expiresAt} className={adminInput} />
          </AdminField>
          <label className="flex items-center gap-2.5 pt-6 text-sm">
            <input type="checkbox" name="isActive" defaultChecked={initial.isActive} className="size-4 accent-espresso" /> Active
          </label>
        </div>
        <button type="submit" className={adminButton} disabled={pending}>
          {pending ? "Saving…" : initial.id ? "Save code" : "Create code"}
        </button>
      </form>
      {initial.id ? (
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm("Delete this discount code?")) event.preventDefault();
          }}
          className="space-y-3 border-t border-line pt-4"
        >
          <FormNotice state={deleteState} />
          <input type="hidden" name="id" value={initial.id} />
          <button type="submit" className={adminButtonDanger} disabled={deleting}>
            {deleting ? "Deleting…" : "Delete code"}
          </button>
        </form>
      ) : null}
    </div>
  );
}
