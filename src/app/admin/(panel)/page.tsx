import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageHeader, AdminSkeleton, Panel, StatCard, StatusBadge } from "@/components/admin/ui";
import { CHART_DAYS, getDashboard } from "@/lib/admin/dashboard";
import { requireStaff } from "@/lib/auth/guards";
import { formatMoney, toPesewas } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Overview" };

function RevenueChart({ daily }: { daily: { day: Date; pesewas: number; orders: number }[] }) {
  const max = Math.max(...daily.map((entry) => entry.pesewas), 1);
  const total = daily.reduce((sum, entry) => sum + entry.pesewas, 0);
  return (
    <figure>
      <figcaption className="sr-only">
        Paid revenue for each of the last {CHART_DAYS} days, totalling {formatMoney(total)}.
      </figcaption>
      <div className="flex h-44 items-end gap-1.5" role="list">
        {daily.map((entry) => {
          const height = entry.pesewas === 0 ? 2 : Math.max(6, (entry.pesewas / max) * 100);
          const label = entry.day.toLocaleDateString("en-GH", { day: "numeric", month: "short", timeZone: "UTC" });
          return (
            <div key={entry.day.toISOString()} role="listitem" className="group relative flex h-full flex-1 flex-col justify-end">
              <div
                className="w-full bg-espresso/80 transition-colors group-hover:bg-gold-deep"
                style={{ height: `${height}%` }}
                aria-label={`${label}: ${formatMoney(entry.pesewas)} from ${entry.orders} orders`}
              />
              <span className="pointer-events-none absolute -top-8 left-1/2 hidden -translate-x-1/2 whitespace-nowrap bg-night px-2 py-1 text-[0.65rem] text-cream group-hover:block">
                {label} · {formatMoney(entry.pesewas, { compact: true })}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between text-[0.65rem] uppercase tracking-[0.12em] text-muted">
        <span>{daily[0]?.day.toLocaleDateString("en-GH", { day: "numeric", month: "short", timeZone: "UTC" })}</span>
        <span>Today</span>
      </div>
    </figure>
  );
}

async function Dashboard() {
  const user = await requireStaff("/admin");
  const data = await getDashboard();
  const greeting = user.name?.split(" ")[0];

  return (
    <>
      <AdminPageHeader eyebrow="Atelier" title={greeting ? `Welcome back, ${greeting}.` : "Welcome back."} description="A live view of sales, orders to make and stock to watch." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue today" value={formatMoney(data.revenueToday.pesewas)} hint={`${data.revenueToday.orders} paid orders`} />
        <StatCard label="Last 7 days" value={formatMoney(data.revenue7.pesewas)} hint={`${data.revenue7.orders} paid orders`} />
        <StatCard label="Last 30 days" value={formatMoney(data.revenue30.pesewas)} hint={`${data.revenue30.orders} paid orders`} />
        <StatCard label="To fulfil" value={String(data.toFulfil)} hint="Paid and in progress" href="/admin/orders?status=to-fulfil" />
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Names to make" value={String(data.personalisedToMake)} hint="Personalised pieces in open orders" href="/admin/production" />
        <StatCard label="Awaiting payment" value={String(data.awaitingPayment)} hint="Reserved, not yet paid" href="/admin/orders?status=PENDING_PAYMENT" />
        <StatCard label="Customer accounts" value={String(data.customers)} href="/admin/customers" />
        <StatCard label="Newsletter" value={String(data.subscribers)} hint="Active subscribers" />
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-3">
        <Panel title={`Paid revenue · last ${CHART_DAYS} days`} className="xl:col-span-2">
          <RevenueChart daily={data.daily} />
        </Panel>
        <Panel title="Low stock" actions={<Link href="/admin/products" className="text-xs text-muted hover:text-espresso">All products</Link>}>
          {data.lowStock.length === 0 ? (
            <p className="text-sm text-muted">Nothing is running low.</p>
          ) : (
            <ul className="divide-y divide-line text-sm">
              {data.lowStock.map((variant) => (
                <li key={variant.id} className="flex items-center justify-between gap-3 py-2.5">
                  <Link href={`/admin/products/${variant.product.id}`} className="min-w-0 truncate hover:text-gold-deep">
                    {variant.product.name} <span className="text-muted">· {variant.name}</span>
                  </Link>
                  <span className={variant.stock === 0 ? "font-medium text-danger" : "text-gold-deep"}>{variant.stock === 0 ? "Sold out" : `${variant.stock} left`}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel title="Latest orders" className="mt-6" actions={<Link href="/admin/orders" className="text-xs text-muted hover:text-espresso">All orders</Link>}>
        {data.recentOrders.length === 0 ? (
          <p className="text-sm text-muted">No orders yet. They will appear here the moment a customer checks out.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {data.recentOrders.map((order) => (
              <li key={order.id}>
                <Link href={`/admin/orders/${order.orderNumber}`} className="grid grid-cols-2 items-center gap-2 py-3 hover:bg-champagne/25 sm:grid-cols-5 sm:px-2">
                  <span className="font-medium">{order.orderNumber}</span>
                  <span className="truncate text-muted sm:col-span-1">
                    {order.firstName} {order.lastName}
                  </span>
                  <span className="text-muted">{formatDateTime(order.createdAt)}</span>
                  <span>
                    <StatusBadge status={order.status} />
                  </span>
                  <span className="text-right tabular-nums">{formatMoney(toPesewas(order.total))}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}

export default function AdminOverviewPage() {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <Dashboard />
    </Suspense>
  );
}
