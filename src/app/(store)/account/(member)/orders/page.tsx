import type { Metadata } from "next";
import { Suspense } from "react";

import { AccountSkeleton } from "@/components/account/AuthShell";
import { OrderRows } from "@/components/orders/OrderRows";
import { requireUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Orders" };

const ORDER_HISTORY_LIMIT = 100;

async function Orders() {
  const user = await requireUser("/account/orders");
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: ORDER_HISTORY_LIMIT,
    select: { id: true, orderNumber: true, createdAt: true, status: true, paymentStatus: true, total: true, _count: { select: { items: true } } },
  });
  return <OrderRows orders={orders} />;
}

export default function OrdersPage() {
  return (
    <div>
      <h1 className="mb-8 font-serif text-5xl font-light">Orders</h1>
      <Suspense fallback={<AccountSkeleton />}>
        <Orders />
      </Suspense>
    </div>
  );
}
