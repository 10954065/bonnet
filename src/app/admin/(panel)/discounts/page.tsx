import type { Metadata } from "next";
import { Suspense } from "react";

import { DiscountForm, type DiscountValues } from "@/components/admin/DiscountForm";
import { AdminPageHeader, AdminSkeleton, Panel, StatusBadge } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatMoney, toPesewas } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Discounts" };

const dateInput = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : "");
const decimal = (value: { toString(): string } | null) => (value === null ? "" : Number(value.toString()).toString());

/** Loads codes with the time they are judged against (kept out of render). */
async function loadDiscounts() {
  const discounts = await db.discount.findMany({ orderBy: [{ isActive: "desc" }, { createdAt: "desc" }], take: 200 });
  return { discounts, now: Date.now() };
}

async function Discounts() {
  const user = await requireStaff("/admin/discounts");
  const { discounts, now } = await loadDiscounts();
  const canEdit = user.role === "ADMIN";

  return (
    <div className="space-y-6">
      {!canEdit ? <p className="border border-line bg-champagne/40 px-4 py-3 text-sm">Only administrators can create or change discount codes.</p> : null}
      <Panel title={`Codes · ${discounts.length}`}>
        {discounts.length === 0 ? <p className="text-sm text-muted">No discount codes yet.</p> : null}
        <div>
          {discounts.map((discount) => {
            const expired = discount.expiresAt !== null && discount.expiresAt.getTime() < now;
            const used = discount.maxUses !== null && discount.usedCount >= discount.maxUses;
            const state = !discount.isActive ? "ARCHIVED" : expired || used ? "CANCELLED" : "ACTIVE";
            const label = !discount.isActive ? "Off" : expired ? "Expired" : used ? "Used up" : "Live";
            const values: DiscountValues = {
              id: discount.id,
              code: discount.code,
              description: discount.description ?? "",
              type: discount.type,
              value: decimal(discount.value),
              minSubtotal: decimal(discount.minSubtotal),
              maxUses: discount.maxUses?.toString() ?? "",
              maxUsesPerCustomer: discount.maxUsesPerCustomer?.toString() ?? "",
              startsAt: dateInput(discount.startsAt),
              expiresAt: dateInput(discount.expiresAt),
              isActive: discount.isActive,
            };
            return (
              <details key={discount.id} className="group border-b border-line last:border-0">
                <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3 py-3.5 text-sm [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-3">
                    <span className="font-mono font-medium tracking-wider">{discount.code}</span>
                    <span className="text-muted">
                      {discount.type === "PERCENTAGE" ? `${Number(discount.value)}% off` : `${formatMoney(toPesewas(discount.value))} off`}
                      {discount.minSubtotal ? ` over ${formatMoney(toPesewas(discount.minSubtotal))}` : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-3 text-xs text-muted">
                    Used {discount.usedCount}
                    {discount.maxUses ? ` / ${discount.maxUses}` : ""}
                    {discount.expiresAt ? ` · ends ${formatDate(discount.expiresAt)}` : ""}
                    <StatusBadge status={state} label={label} />
                  </span>
                </summary>
                {canEdit ? (
                  <div className="pb-6 pt-2">
                    <DiscountForm initial={values} />
                  </div>
                ) : null}
              </details>
            );
          })}
        </div>
      </Panel>
      {canEdit ? (
        <Panel title="New code">
          <DiscountForm
            initial={{ code: "", description: "", type: "PERCENTAGE", value: "", minSubtotal: "", maxUses: "", maxUsesPerCustomer: "1", startsAt: "", expiresAt: "", isActive: true }}
          />
        </Panel>
      ) : null}
    </div>
  );
}

export default function DiscountsPage() {
  return (
    <>
      <AdminPageHeader eyebrow="Marketing" title="Discount codes" description="Codes customers enter in the bag or at checkout. Totals are always re-checked on the server." />
      <Suspense fallback={<AdminSkeleton />}>
        <Discounts />
      </Suspense>
    </>
  );
}
