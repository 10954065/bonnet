import Image from "next/image";
import Link from "next/link";

import type { AccessibleOrder } from "@/lib/orders/access";
import { formatMoney, toPesewas } from "@/lib/money";
import { enumLabel, formatDateTime } from "@/lib/utils";

/** Order lines, totals and delivery details. Shared by the confirmation page and the account. */
export function OrderSummary({ order }: { order: AccessibleOrder }) {
  const discount = toPesewas(order.discountTotal);
  const tax = toPesewas(order.taxTotal);
  return (
    <div className="grid gap-12 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <h2 className="eyebrow mb-4">Items</h2>
        <ul className="divide-y divide-line border-y border-line">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-4 py-5">
              <div className="relative h-24 w-20 shrink-0 overflow-hidden bg-sand">
                {item.imageUrl ? <Image src={item.imageUrl} alt="" fill sizes="80px" className="object-cover" /> : null}
              </div>
              <div className="min-w-0 flex-1">
                {item.productSlug ? (
                  <Link href={`/products/${item.productSlug}`} className="font-serif text-lg leading-tight hover:text-gold-deep">
                    {item.productName}
                  </Link>
                ) : (
                  <p className="font-serif text-lg leading-tight">{item.productName}</p>
                )}
                <p className="mt-1 text-xs text-muted">
                  {item.variantName} · Qty {item.quantity}
                </p>
              </div>
              <p className="text-sm tabular-nums">{formatMoney(toPesewas(item.lineTotal))}</p>
            </li>
          ))}
        </ul>
        <dl className="mt-6 space-y-2.5 text-sm">
          <div className="flex justify-between">
            <dt>Subtotal</dt>
            <dd className="tabular-nums">{formatMoney(toPesewas(order.subtotal))}</dd>
          </div>
          {discount > 0 ? (
            <div className="flex justify-between text-gold-deep">
              <dt>Discount{order.discountCode ? ` (${order.discountCode})` : ""}</dt>
              <dd className="tabular-nums">−{formatMoney(discount)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between">
            <dt>{order.deliveryMethod === "PICKUP" ? "Pickup" : "Delivery"}</dt>
            <dd className="tabular-nums">{toPesewas(order.deliveryFee) === 0 ? "Free" : formatMoney(toPesewas(order.deliveryFee))}</dd>
          </div>
          {tax > 0 ? (
            <div className="flex justify-between text-muted">
              <dt>Tax</dt>
              <dd className="tabular-nums">{formatMoney(tax)}</dd>
            </div>
          ) : null}
          <div className="flex justify-between border-t border-line pt-3 text-base font-medium">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatMoney(toPesewas(order.total))}</dd>
          </div>
        </dl>
      </div>

      <div className="space-y-8 lg:col-span-4 lg:col-start-9">
        <div>
          <h2 className="eyebrow mb-3">Order</h2>
          <p className="text-sm leading-relaxed text-espresso/85">
            {order.orderNumber}
            <br />
            Placed {formatDateTime(order.createdAt)}
            <br />
            Status: {enumLabel(order.status)}
            <br />
            Payment: {enumLabel(order.paymentStatus)}
          </p>
        </div>
        <div>
          <h2 className="eyebrow mb-3">{order.deliveryMethod === "PICKUP" ? "Pickup" : "Delivery"}</h2>
          <p className="text-sm leading-relaxed text-espresso/85">
            {order.firstName} {order.lastName}
            <br />
            {order.phone}
            {order.deliveryMethod !== "PICKUP" ? (
              <>
                <br />
                {order.addressLine}
                <br />
                {[order.city, order.region].filter(Boolean).join(", ")}
              </>
            ) : null}
          </p>
          {order.trackingNumber ? (
            <p className="mt-3 text-sm">
              Tracking: {order.carrier ? `${order.carrier} · ` : ""}
              {order.trackingUrl && /^https:\/\//i.test(order.trackingUrl) ? (
                <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer" className="link-underline-static">
                  {order.trackingNumber}
                </a>
              ) : (
                order.trackingNumber
              )}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
