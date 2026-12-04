import type { Metadata } from "next";
import { Suspense } from "react";

import { AdminPageHeader, AdminSkeleton, EmptyState, Pagination, tableClasses } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatDateTime } from "@/lib/utils";

export const metadata: Metadata = { title: "Activity log" };

const PAGE_SIZE = 50;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Activity({ searchParams }: { searchParams: SearchParams }) {
  await requireStaff("/admin/activity");
  const params = await searchParams;
  const page = Math.max(1, Number.parseInt(typeof params.page === "string" ? params.page : "1", 10) || 1);
  const [total, entries] = await Promise.all([
    db.adminActivityLog.count(),
    db.adminActivityLog.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: { id: true, action: true, summary: true, createdAt: true, ipAddress: true, user: { select: { email: true, name: true } } },
    }),
  ]);

  if (entries.length === 0) return <EmptyState title="No activity yet." body="Every change made in the admin is recorded here." />;
  return (
    <>
      <div className={tableClasses.wrap}>
        <table className={tableClasses.table}>
          <thead className={tableClasses.head}>
            <tr>
              <th className={tableClasses.th}>When</th>
              <th className={tableClasses.th}>Who</th>
              <th className={tableClasses.th}>What</th>
              <th className={tableClasses.th}>Action</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr key={entry.id} className={tableClasses.row}>
                <td className={`${tableClasses.td} whitespace-nowrap text-muted`}>{formatDateTime(entry.createdAt)}</td>
                <td className={tableClasses.td}>{entry.user?.name ?? entry.user?.email ?? "Removed user"}</td>
                <td className={tableClasses.td}>{entry.summary ?? "—"}</td>
                <td className={`${tableClasses.td} font-mono text-xs text-muted`}>{entry.action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={page} pageCount={Math.max(1, Math.ceil(total / PAGE_SIZE))} hrefFor={(target) => `/admin/activity?page=${target}`} />
    </>
  );
}

export default function ActivityPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <AdminPageHeader eyebrow="Security" title="Activity log" description="A record of every change made in the admin, newest first." />
      <Suspense fallback={<AdminSkeleton />}>
        <Activity searchParams={searchParams} />
      </Suspense>
    </>
  );
}
