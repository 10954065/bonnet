import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { CancelRefundForms, FulfilmentForm, NotesForm, PrintButton } from "@/components/admin/OrderActions";
import { AdminPageHeader, AdminSkeleton, Panel, StatusBadge } from "@/components/admin/ui";
import { BonnetPreview } from "@/components/personalize/BonnetPreview";
import { requireStaff } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatMoney, toPesewas } from "@/lib/money";
import { OrderDesign3D } from "@/components/studio3d/OrderDesign3D";
import { parseStoredConfiguration } from "@/lib/customization/configuration";
import { describeOrderedDesign } from "@/lib/customization/describe";
import { parseStoredPersonalization, storedSatinHex } from "@/lib/personalization/options";
import { enumLabel, formatDateTime, whatsappLink } from "@/lib/utils";

export const metadata: Metadata = { title: "Order" };

/** Orders are never prerendered; one placeholder lets the admin shell prerender. */
export function generateStaticParams() {
  return [{ orderNumber: "MHM-PREVIEW0" }];
}

async function OrderDetail({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = await params;
  await requireStaff(`/admin/orders/${encodeURIComponent(orderNumber)}`);
  const order = await db.order.findUnique({
    where: { orderNumber: decodeURIComponent(orderNumber).slice(0, 30) },
    include: { items: { orderBy: { id: "asc" } }, payments: { orderBy: { createdAt: "desc" } }, user: { select: { id: true, email: true } } },
  });
  if (!order) notFound();

  const money = (value: { toString(): string }) => formatMoney(toPesewas(value));
  const whatsapp = whatsappLink(order.phone.replace(/^0/, "233"), `Hello ${order.firstName}, this is about your order ${order.orderNumber}.`);
  const timeline = [
    { label: "Placed", at: order.createdAt },
    { label: "Paid", at: order.paidAt },
    { label: "Shipped", at: order.shippedAt },
    { label: "Delivered", at: order.deliveredAt },
    { label: "Cancelled", at: order.cancelledAt },
    { label: "Refunded", at: order.refundedAt },
  ].filter((entry): entry is { label: string; at: Date } => entry.at !== null);

  return (
    <>
      <Link href="/admin/orders" className="mb-4 inline-block text-sm text-muted hover:text-espresso print:hidden">
        ← All orders
      </Link>
      <AdminPageHeader
        eyebrow={`Placed ${formatDateTime(order.createdAt)}`}
        title={order.orderNumber}
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <StatusBadge status={order.status} />
            <StatusBadge status={order.paymentStatus} label={`Payment: ${enumLabel(order.paymentStatus)}`} />
            <span className="print:hidden">
              <PrintButton />
            </span>
          </div>
        }
      />

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Panel title={`Items · ${order.items.reduce((sum, item) => sum + item.quantity, 0)} pieces`}>
            <ul className="divide-y divide-line">
              {order.items.map((item) => {
                const personalization = parseStoredPersonalization(item.personalization);
                const design = describeOrderedDesign(item.personalization);
                const configuration = parseStoredConfiguration(item.personalization);
                return (
                  <li key={item.id} className="flex flex-col gap-4 py-5 first:pt-0 last:pb-0 sm:flex-row">
                    {personalization ? (
                      <div className="w-full shrink-0 space-y-2 sm:w-56">
                        <div className="border border-line bg-[radial-gradient(ellipse_at_50%_40%,#fffdf9,#ece3d6)] p-2">
                          <BonnetPreview design={{ satinHex: storedSatinHex(item.personalization), ...personalization }} label={`Design for ${personalization.name}`} />
                        </div>
                        {configuration ? <OrderDesign3D personalization={personalization} configuration={configuration} satinHex={storedSatinHex(item.personalization)} /> : null}
                      </div>
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-serif text-xl leading-tight">{item.productName}</p>
                          <p className="mt-1 text-xs text-muted">
                            {item.variantName} · SKU {item.sku} · Qty {item.quantity}
                          </p>
                        </div>
                        <p className="text-sm tabular-nums">{money(item.lineTotal)}</p>
                      </div>
                      {design ? (
                        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 border-l-2 border-gold pl-4 text-sm" data-testid="order-design">
                          {design.configurationId ? (
                            <div className="col-span-2">
                              <dt className="text-[0.66rem] uppercase tracking-[0.14em] text-muted">Design ID</dt>
                              <dd className="font-mono text-sm">{design.configurationId}</dd>
                            </div>
                          ) : null}
                          {design.rows.map((row, index) => (
                            <div key={`${row.label}-${index}`}>
                              <dt className="text-[0.66rem] uppercase tracking-[0.14em] text-muted">{row.label}</dt>
                              <dd className={row.label === "Name" ? "font-serif text-2xl" : ""}>{row.value}</dd>
                            </div>
                          ))}
                          <div>
                            <dt className="text-[0.66rem] uppercase tracking-[0.14em] text-muted">Fee included</dt>
                            <dd>{money(item.personalizationFee)} each</dd>
                          </div>
                        </dl>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-6 space-y-1.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{money(order.subtotal)}</dd></div>
              {toPesewas(order.discountTotal) > 0 ? (
                <div className="flex justify-between text-gold-deep"><dt>Discount {order.discountCode ? `(${order.discountCode})` : ""}</dt><dd className="tabular-nums">−{money(order.discountTotal)}</dd></div>
              ) : null}
              <div className="flex justify-between"><dt>{enumLabel(order.deliveryMethod)} delivery</dt><dd className="tabular-nums">{money(order.deliveryFee)}</dd></div>
              {toPesewas(order.taxTotal) > 0 ? <div className="flex justify-between"><dt>Tax</dt><dd className="tabular-nums">{money(order.taxTotal)}</dd></div> : null}
              <div className="flex justify-between border-t border-line pt-2 text-base font-medium"><dt>Total</dt><dd className="tabular-nums">{money(order.total)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Payments" className="print:hidden">
            {order.payments.length === 0 ? (
              <p className="text-sm text-muted">No payment attempts yet.</p>
            ) : (
              <ul className="divide-y divide-line text-sm">
                {order.payments.map((payment) => (
                  <li key={payment.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <span className="font-mono text-xs">{payment.reference}</span>
                    <span className="text-muted">{payment.channel ? enumLabel(payment.channel) : "Paystack"}</span>
                    <StatusBadge status={payment.status === "SUCCESS" ? "PAID" : payment.status} label={enumLabel(payment.status)} />
                    <span className="tabular-nums">{formatMoney(payment.amount)}</span>
                    <span className="text-xs text-muted">{formatDateTime(payment.paidAt ?? payment.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <p className="font-serif text-xl">
              {order.firstName} {order.lastName}
            </p>
            <p className="mt-1 text-sm">
              <a href={`mailto:${order.email}`} className="link-underline-static">{order.email}</a>
            </p>
            <p className="mt-1 text-sm">
              <a href={`tel:${order.phone}`} className="link-underline-static">{order.phone}</a>
              {whatsapp ? (
                <>
                  {" · "}
                  <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="link-underline-static print:hidden">WhatsApp</a>
                </>
              ) : null}
            </p>
            <p className="mt-3 text-xs text-muted">{order.user ? "Has an account" : "Guest checkout"}</p>
          </Panel>

          <Panel title={order.deliveryMethod === "PICKUP" ? "Pickup" : "Delivery"}>
            {order.deliveryMethod === "PICKUP" ? (
              <p className="text-sm">Customer will collect.</p>
            ) : (
              <address className="text-sm not-italic leading-relaxed">
                {order.addressLine}
                <br />
                {[order.city, order.region].filter(Boolean).join(", ")}
              </address>
            )}
            {order.deliveryInstructions ? <p className="mt-3 border-l-2 border-gold pl-3 text-sm italic">{order.deliveryInstructions}</p> : null}
            {order.trackingNumber ? (
              <p className="mt-3 text-sm">
                {order.carrier ?? "Courier"} · {order.trackingNumber}
              </p>
            ) : null}
          </Panel>

          <Panel title="Fulfilment" className="print:hidden">
            <FulfilmentForm
              orderId={order.id}
              status={order.status}
              paymentStatus={order.paymentStatus}
              carrier={order.carrier}
              trackingNumber={order.trackingNumber}
              trackingUrl={order.trackingUrl}
            />
          </Panel>

          <Panel title="Timeline">
            <ol className="space-y-2 text-sm">
              {timeline.map((entry) => (
                <li key={entry.label} className="flex justify-between gap-3">
                  <span>{entry.label}</span>
                  <span className="text-muted">{formatDateTime(entry.at)}</span>
                </li>
              ))}
            </ol>
          </Panel>

          <Panel title="Internal notes" className="print:hidden">
            <NotesForm orderId={order.id} notes={order.adminNotes} />
          </Panel>

          <Panel title="Cancel or refund" className="print:hidden">
            <CancelRefundForms orderId={order.id} status={order.status} paymentStatus={order.paymentStatus} />
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function AdminOrderPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  return (
    <Suspense fallback={<AdminSkeleton />}>
      <OrderDetail params={params} />
    </Suspense>
  );
}
