import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AdminPageHeader, AdminSkeleton, EmptyState, Pagination, adminButton, adminInput, tableClasses } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatMoney, toPesewas } from "@/lib/money";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 30;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Everyone who has bought (guests included), grouped by the email used at checkout. */
async function Customers({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff("/admin/customers");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().toLowerCase().slice(0, 80) : "";
  const page = Math.max(1, Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1);
  const where = { paymentStatus: { in: ["PAID" as const, "REFUNDED" as const] }, ...(q ? { email: { contains: q, mode: "insensitive" as const } } : {}) };

  const [groups, totalGroups, accounts] = await Promise.all([
    db.order.groupBy({
      by: ["email"],
      where,
      _count: { _all: true },
      _sum: { total: true },
      _max: { createdAt: true },
      orderBy: { _max: { createdAt: "desc" } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    db.order.groupBy({ by: ["email"], where }).then((rows) => rows.length),
    db.user.count({ where: { role: "CUSTOMER" } }),
  ]);

  const emails = groups.map((group) => group.email);
  const [latest, users] = await Promise.all([
    db.order.findMany({ where: { email: { in: emails } }, orderBy: { createdAt: "desc" }, distinct: ["email"], select: { email: true, firstName: true, lastName: true, phone: true, region: true } }),
    db.user.findMany({ where: { email: { in: emails } }, select: { email: true, createdAt: true } }),
  ]);
  const details = new Map(latest.map((row) => [row.email, row]));
  const accountByEmail = new Map(users.map((row) => [row.email, row]));

  return (
    <>
      <p className="mb-5 text-sm text-muted">{accounts} registered accounts · {totalGroups} customers with paid orders</p>
      <form className="mb-6 flex flex-col gap-3 sm:flex-row" role="search">
        <input name="q" defaultValue={q} placeholder="Search by email" aria-label="Search customers" className={`${adminInput} sm:max-w-sm`} />
        <button type="submit" className={adminButton}>
          Search
        </button>
      </form>
      {groups.length === 0 ? (
        <EmptyState title={q ? "No customers match." : "No paying customers yet."} body="Customers appear here after their first paid order." />
      ) : (
        <div className={tableClasses.wrap}>
          <table className={tableClasses.table}>
            <thead className={tableClasses.head}>
              <tr>
                <th className={tableClasses.th}>Customer</th>
                <th className={tableClasses.th}>Phone · region</th>
                <th className={tableClasses.th}>Orders</th>
                <th className={tableClasses.th}>Last order</th>
                <th className={`${tableClasses.th} text-right`}>Spent</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((group) => {
                const info = details.get(group.email);
                const account = accountByEmail.get(group.email);
                return (
                  <tr key={group.email} className={tableClasses.row}>
                    <td className={tableClasses.td}>
                      <Link href={`/admin/orders?q=${encodeURIComponent(group.email)}`} className="hover:text-gold-deep">
                        <span className="block font-medium">{info ? `${info.firstName} ${info.lastName}` : group.email}</span>
                        <span className="block text-xs text-muted">
                          {group.email} · {account ? `account since ${formatDate(account.createdAt)}` : "guest"}
                        </span>
                      </Link>
                    </td>
                    <td className={`${tableClasses.td} text-muted`}>
                      {info?.phone ?? "—"}
                      {info?.region ? ` · ${info.region}` : ""}
                    </td>
                    <td className={tableClasses.td}>{group._count._all}</td>
                    <td className={`${tableClasses.td} text-muted`}>{group._max.createdAt ? formatDate(group._max.createdAt) : "—"}</td>
                    <td className={`${tableClasses.td} text-right tabular-nums`}>{formatMoney(toPesewas(group._sum.total))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} pageCount={Math.max(1, Math.ceil(totalGroups / PAGE_SIZE))} hrefFor={(target) => `/admin/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(target) })}`} />
    </>
  );
}

export default function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <AdminPageHeader eyebrow="People" title="Customers" description="Everyone who has ordered — guests and account holders alike." />
      <Suspense fallback={<AdminSkeleton />}>
        <Customers searchParams={searchParams} />
      </Suspense>
    </>
  );
}
