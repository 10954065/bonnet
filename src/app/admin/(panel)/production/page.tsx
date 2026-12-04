import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageHeader, AdminSkeleton, EmptyState, StatusBadge } from "@/components/admin/ui";
import { BonnetPreview } from "@/components/personalize/BonnetPreview";
import { storeConfig } from "@/config/store";
import { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { OrderDesign3D } from "@/components/studio3d/OrderDesign3D";
import { parseStoredConfiguration } from "@/lib/customization/configuration";
import { describeOrderedDesign } from "@/lib/customization/describe";
import { parseStoredPersonalization, storedSatinHex } from "@/lib/personalization/options";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Production" };

const QUEUE_LIMIT = 200;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Loads the making queue with the time ages are measured from (kept out of render). */
async function loadQueue() {
  const items = await db.orderItem.findMany({
    where: { personalization: { not: Prisma.DbNull }, order: { status: { in: ["PAID", "PROCESSING"] } } },
    orderBy: [{ order: { paidAt: "asc" } }, { id: "asc" }],
    take: QUEUE_LIMIT,
    select: {
      id: true,
      productName: true,
      variantName: true,
      quantity: true,
      personalization: true,
      order: { select: { orderNumber: true, firstName: true, lastName: true, status: true, paidAt: true, createdAt: true } },
    },
  });
  return { items, now: Date.now() };
}

async function Queue() {
  await requireStaff("/admin/production");
  const { items, now } = await loadQueue();

  if (items.length === 0) {
    return <EmptyState title="Nothing to make right now." body="Personalised pieces from paid orders appear here, oldest first, until the order ships." />;
  }

  return (
    <ul className="grid gap-5 sm:grid-cols-2 2xl:grid-cols-3">
      {items.map((item) => {
        const personalization = parseStoredPersonalization(item.personalization);
        const design = describeOrderedDesign(item.personalization);
        const configuration = parseStoredConfiguration(item.personalization);
        if (!personalization || !design) return null;
        const since = item.order.paidAt ?? item.order.createdAt;
        const days = Math.floor((now - since.getTime()) / DAY_MS);
        return (
          <li key={item.id} className="flex flex-col border border-line bg-white/50">
            <div className="relative border-b border-line bg-[radial-gradient(ellipse_at_50%_40%,#fffdf9,#ece3d6)] px-6 pt-4">
              <BonnetPreview design={{ satinHex: storedSatinHex(item.personalization), ...personalization }} label={`Design for ${personalization.name}`} />
              {item.quantity > 1 ? (
                <span className="absolute right-3 top-3 bg-night px-2 py-1 text-xs font-medium text-cream">× {item.quantity}</span>
              ) : null}
            </div>
            <div className="flex flex-1 flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <p className="font-serif text-3xl leading-none">{personalization.name}</p>
                <StatusBadge status={item.order.status} label={item.order.status === "PAID" ? "To start" : "In progress"} />
              </div>
              <p className="mt-2 text-xs text-muted">
                {item.productName} · {item.variantName}
              </p>
              <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                {design.rows
                  .filter((row) => row.label !== "Name")
                  .map((row, index) => (
                    <div key={`${row.label}-${index}`} className="flex flex-col">
                      <dt className="text-muted">{row.label}</dt>
                      <dd>{row.value}</dd>
                    </div>
                  ))}
              </dl>
              {configuration ? (
                <div className="mt-4 space-y-2">
                  <p className="font-mono text-[0.7rem] text-muted">{configuration.id}</p>
                  <OrderDesign3D personalization={personalization} configuration={configuration} satinHex={storedSatinHex(item.personalization)} />
                </div>
              ) : null}
              <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4 text-xs">
                <Link href={`/admin/orders/${item.order.orderNumber}`} className="font-medium hover:text-gold-deep">
                  {item.order.orderNumber} · {item.order.firstName}
                </Link>
                <span className={days >= 3 ? "font-medium text-danger" : "text-muted"}>
                  Paid {formatDate(since)}
                  {days > 0 ? ` · ${days}d` : " · today"}
                </span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function ProductionPage() {
  return (
    <>
      <AdminPageHeader
        eyebrow="Atelier"
        title="Production"
        description={`Every personalised piece in paid orders, oldest first. Promised dispatch: ${storeConfig.personalization.productionTime}. Pieces waiting 3+ days are flagged.`}
      />
      <Suspense fallback={<AdminSkeleton />}>
        <Queue />
      </Suspense>
    </>
  );
}
