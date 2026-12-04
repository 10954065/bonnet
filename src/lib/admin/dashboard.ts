import "server-only";

import { storeConfig } from "@/config/store";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { toPesewas } from "@/lib/money";

const DAY_MS = 24 * 60 * 60 * 1000;
export const CHART_DAYS = 14;

/** Ghana runs on UTC all year, so calendar days are UTC days. */
function startOfUtcDay(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

async function paidRevenueSince(since: Date): Promise<{ pesewas: number; orders: number }> {
  const result = await db.order.aggregate({
    where: { paymentStatus: "PAID", paidAt: { gte: since } },
    _sum: { total: true },
    _count: { _all: true },
  });
  return { pesewas: toPesewas(result._sum.total), orders: result._count._all };
}

/** Everything on the admin overview — all figures come straight from orders and stock. */
export async function getDashboard() {
  const now = new Date();
  const today = startOfUtcDay(now);
  const chartStart = new Date(today.getTime() - (CHART_DAYS - 1) * DAY_MS);

  const [
    revenueToday,
    revenue7,
    revenue30,
    toFulfil,
    awaitingPayment,
    personalisedToMake,
    lowStock,
    recentOrders,
    dailyRows,
    customers,
    subscribers,
  ] = await Promise.all([
    paidRevenueSince(today),
    paidRevenueSince(new Date(today.getTime() - 6 * DAY_MS)),
    paidRevenueSince(new Date(today.getTime() - 29 * DAY_MS)),
    db.order.count({ where: { status: { in: ["PAID", "PROCESSING"] } } }),
    db.order.count({ where: { status: "PENDING_PAYMENT" } }),
    db.orderItem.aggregate({
      where: { personalization: { not: Prisma.DbNull }, order: { status: { in: ["PAID", "PROCESSING"] } } },
      _sum: { quantity: true },
    }),
    db.productVariant.findMany({
      where: { isActive: true, stock: { lte: storeConfig.catalog.lowStockThreshold }, product: { status: "ACTIVE" } },
      orderBy: { stock: "asc" },
      take: 8,
      select: { id: true, name: true, stock: true, product: { select: { id: true, name: true } } },
    }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, orderNumber: true, firstName: true, lastName: true, total: true, status: true, paymentStatus: true, createdAt: true },
    }),
    db.$queryRaw<{ day: Date; total: string | null; orders: bigint }[]>`
      SELECT date_trunc('day', "paidAt") AS day, SUM("total")::text AS total, COUNT(*) AS orders
      FROM "Order"
      WHERE "paymentStatus" = 'PAID' AND "paidAt" >= ${chartStart}
      GROUP BY 1 ORDER BY 1`,
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.newsletterSubscriber.count({ where: { status: "SUBSCRIBED" } }),
  ]);

  const byDay = new Map(dailyRows.map((row) => [startOfUtcDay(new Date(row.day)).getTime(), row]));
  const daily = Array.from({ length: CHART_DAYS }, (_, index) => {
    const day = new Date(chartStart.getTime() + index * DAY_MS);
    const row = byDay.get(day.getTime());
    return { day, pesewas: row?.total ? toPesewas(row.total) : 0, orders: row ? Number(row.orders) : 0 };
  });

  return {
    revenueToday,
    revenue7,
    revenue30,
    toFulfil,
    awaitingPayment,
    personalisedToMake: personalisedToMake._sum.quantity ?? 0,
    lowStock,
    recentOrders,
    daily,
    customers,
    subscribers,
  };
}
