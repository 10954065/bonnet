import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageHeader, AdminSkeleton, EmptyState, Pagination, StatusBadge, adminButton, adminInput, tableClasses } from "@/components/admin/ui";
import { Prisma } from "@/generated/prisma/client";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatMoney, toPesewas } from "@/lib/money";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Orders" };

const PAGE_SIZE = 25;
const FILTERS = [
  { value: "", label: "All orders" },
  { value: "to-fulfil", label: "To fulfil" },
  { value: "PENDING_PAYMENT", label: "Awaiting payment" },
  { value: "PROCESSING", label: "Being made" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "REFUNDED", label: "Refunded" },
] as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function whereFor(q: string, status: string): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = {};
  if (status === "to-fulfil") where.status = { in: ["PAID", "PROCESSING"] };
  else if (FILTERS.some((filter) => filter.value === status && status !== "")) where.status = status as Prisma.EnumOrderStatusFilter["equals"];
  if (q) {
    const contains = { contains: q, mode: "insensitive" as const };
    where.OR = [{ orderNumber: contains }, { email: contains }, { firstName: contains }, { lastName: contains }, { phone: contains }];
  }
  return where;
}

async function OrdersTable({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff("/admin/orders");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const status = typeof params.status === "string" ? params.status : "";
  const page = Math.max(1, Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1);
  const where = whereFor(q, status);

  const [total, orders] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        orderNumber: true,
        createdAt: true,
        firstName: true,
        lastName: true,
        email: true,
        total: true,
        status: true,
        paymentStatus: true,
        deliveryMethod: true,
        items: { select: { quantity: true, personalization: true } },
      },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hrefFor = (target: number) => `/admin/orders?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(target) })}`;

  return (
    <>
      <form className="mb-6 flex flex-col gap-3 sm:flex-row" role="search">
        <input name="q" defaultValue={q} placeholder="Search order number, name, email or phone" aria-label="Search orders" className={`${adminInput} sm:max-w-md`} />
        <select name="status" defaultValue={status} aria-label="Filter by status" className={`${adminInput} sm:w-52`}>
          {FILTERS.map((filter) => (
            <option key={filter.value} value={filter.value}>
              {filter.label}
            </option>
          ))}
        </select>
        <button type="submit" className={adminButton}>
          Apply
        </button>
      </form>

      {orders.length === 0 ? (
        <EmptyState title={q || status ? "No orders match." : "No orders yet."} body={q || status ? "Try a different search or filter." : "New orders appear here as soon as customers check out."} />
      ) : (
        <div className={tableClasses.wrap}>
          <table className={tableClasses.table}>
            <thead className={tableClasses.head}>
              <tr>
                <th className={tableClasses.th}>Order</th>
                <th className={tableClasses.th}>Placed</th>
                <th className={tableClasses.th}>Customer</th>
                <th className={tableClasses.th}>Items</th>
                <th className={tableClasses.th}>Payment</th>
                <th className={tableClasses.th}>Status</th>
                <th className={`${tableClasses.th} text-right`}>Total</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => {
                const pieces = order.items.reduce((sum, item) => sum + item.quantity, 0);
                const named = order.items.filter((item) => item.personalization !== null).reduce((sum, item) => sum + item.quantity, 0);
                return (
                  <tr key={order.id} className={tableClasses.row}>
                    <td className={tableClasses.td}>
                      <Link href={`/admin/orders/${order.orderNumber}`} className="font-medium hover:text-gold-deep">
                        {order.orderNumber}
                      </Link>
                    </td>
                    <td className={`${tableClasses.td} whitespace-nowrap text-muted`}>{formatDateTime(order.createdAt)}</td>
                    <td className={tableClasses.td}>
                      <span className="block">
                        {order.firstName} {order.lastName}
                      </span>
                      <span className="block text-xs text-muted">{order.email}</span>
                    </td>
                    <td className={tableClasses.td}>
                      {pieces}
                      {named > 0 ? <span className="ml-2 text-xs text-gold-deep">✶ {named} named</span> : null}
                    </td>
                    <td className={tableClasses.td}>
                      <StatusBadge status={order.paymentStatus} />
                    </td>
                    <td className={tableClasses.td}>
                      <StatusBadge status={order.status} />
                    </td>
                    <td className={`${tableClasses.td} text-right tabular-nums`}>{formatMoney(toPesewas(order.total))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageCount={pageCount} hrefFor={hrefFor} />
    </>
  );
}

export default function AdminOrdersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <AdminPageHeader eyebrow="Sales" title="Orders" description="Search, fulfil and track every order. Personalised pieces are marked ✶." />
      <Suspense fallback={<AdminSkeleton />}>
        <OrdersTable searchParams={searchParams} />
      </Suspense>
    </>
  );
}
