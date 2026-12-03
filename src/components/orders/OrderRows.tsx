import Link from "next/link";

import { ButtonLink } from "@/components/ui/Button";
import { formatMoney, toPesewas } from "@/lib/money";
import { enumLabel, formatDate } from "@/lib/utils";

type OrderRow = {
  id: string;
  orderNumber: string;
  createdAt: Date;
  status: string;
  paymentStatus: string;
  total: { toString(): string };
  _count: { items: number };
};

/** A customer's order history as a compact list. */
export function OrderRows({ orders }: { orders: OrderRow[] }) {
  if (orders.length === 0) {
    return (
      <div className="border border-line px-6 py-12 text-center">
        <p className="font-serif text-2xl italic">No orders yet.</p>
        <ButtonLink href="/shop" variant="outline" className="mt-6">
          Discover the collection
        </ButtonLink>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={`/account/orders/${order.orderNumber}`}
            className="group grid grid-cols-2 gap-x-4 gap-y-1 py-5 transition-colors hover:bg-champagne/30 sm:grid-cols-4 sm:items-center sm:px-3"
          >
            <span className="font-medium tracking-wide group-hover:text-gold-deep">{order.orderNumber}</span>
            <span className="text-right text-sm tabular-nums sm:order-last">{formatMoney(toPesewas(order.total))}</span>
            <span className="text-sm text-muted">{formatDate(order.createdAt)}</span>
            <span className="text-right text-xs uppercase tracking-[0.14em] text-espresso/70 sm:text-left">
              {order.paymentStatus === "PAID" || order.status === "CANCELLED" ? enumLabel(order.status) : "Awaiting payment"} ·{" "}
              {order._count.items} {order._count.items === 1 ? "item" : "items"}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
