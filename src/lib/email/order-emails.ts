import "server-only";

import { getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/env";
import { formatMoney, toPesewas } from "@/lib/money";
import { describePersonalization, parseStoredPersonalization } from "@/lib/personalization/options";
import { enumLabel } from "@/lib/utils";

import { adminNotificationAddress, sendEmail } from "./send";
import { emailButton, emailLayout, escapeHtml } from "./templates";

async function loadOrder(orderId: string) {
  return db.order.findUnique({ where: { id: orderId }, include: { items: true } });
}

type LoadedOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

/** "Name: Ama · Lettering: Signature …" for personalised pieces, escaped for HTML. */
function personalizationLine(value: unknown): string {
  const personalization = parseStoredPersonalization(value);
  if (!personalization) return "";
  const text = describePersonalization(personalization)
    .map((row) => `${row.label}: ${row.value}`)
    .join(" · ");
  return `<br><span style="font-size:12px;color:#261C18;">${escapeHtml(text)}</span>`;
}

function itemsTable(order: LoadedOrder): string {
  const rows = order.items
    .map(
      (item) => `<tr>
<td style="padding:10px 0;border-bottom:1px solid #E7DED3;">${escapeHtml(item.productName)}<br><span style="font-size:12px;color:#8A786A;">${escapeHtml(item.variantName)} × ${item.quantity}</span>${personalizationLine(item.personalization)}</td>
<td style="padding:10px 0;border-bottom:1px solid #E7DED3;text-align:right;white-space:nowrap;">${formatMoney(toPesewas(item.lineTotal))}</td>
</tr>`,
    )
    .join("");
  const totalRow = (label: string, value: string, bold = false) =>
    `<tr><td style="padding:6px 0;${bold ? "font-weight:bold;" : ""}">${label}</td><td style="padding:6px 0;text-align:right;${bold ? "font-weight:bold;" : ""}">${value}</td></tr>`;
  const discount = toPesewas(order.discountTotal);
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="font-size:14px;margin:20px 0;">${rows}
${totalRow("Subtotal", formatMoney(toPesewas(order.subtotal)))}
${discount > 0 ? totalRow(`Discount${order.discountCode ? ` (${escapeHtml(order.discountCode)})` : ""}`, `−${formatMoney(discount)}`) : ""}
${totalRow(order.deliveryMethod === "PICKUP" ? "Pickup" : "Delivery", formatMoney(toPesewas(order.deliveryFee)))}
${totalRow("Total paid", formatMoney(toPesewas(order.total)), true)}
</table>`;
}

function deliveryBlock(order: LoadedOrder): string {
  if (order.deliveryMethod === "PICKUP") return "<p><strong>Pickup</strong> — we will contact you with pickup details.</p>";
  return `<p><strong>${escapeHtml(enumLabel(order.deliveryMethod))} delivery to</strong><br>${escapeHtml(`${order.firstName} ${order.lastName}`)}<br>${escapeHtml(order.addressLine ?? "")}<br>${escapeHtml([order.city, order.region].filter(Boolean).join(", "))}<br>${escapeHtml(order.phone)}</p>`;
}

/** Customer confirmation + store notification once payment is verified. */
export async function sendOrderPaidEmails(orderId: string): Promise<void> {
  const [order, settings] = await Promise.all([loadOrder(orderId), getStoreSettings()]);
  if (!order) return;
  const base = siteUrl();
  const viewUrl = `${base}/order-lookup?order=${encodeURIComponent(order.orderNumber)}`;

  const customerHtml = emailLayout({
    storeName: settings.storeName,
    preheader: `Order ${order.orderNumber} is confirmed.`,
    body: `<p style="font-family:Georgia,serif;font-size:22px;margin:0 0 12px;">Thank you, ${escapeHtml(order.firstName)}.</p>
<p>Your order <strong>${escapeHtml(order.orderNumber)}</strong> is confirmed and payment has been received. We'll let you know as soon as it ships.</p>
${itemsTable(order)}
${deliveryBlock(order)}
${emailButton(viewUrl, "View your order")}
<p style="font-size:13px;color:#8A786A;">Questions? Reply to this email${settings.whatsappNumber ? " or message us on WhatsApp" : ""}.</p>`,
  });

  await sendEmail({
    to: order.email,
    subject: `Your ${settings.storeName} order ${order.orderNumber} is confirmed`,
    html: customerHtml,
    text: `Thank you, ${order.firstName}. Your order ${order.orderNumber} is confirmed. Total paid: ${formatMoney(toPesewas(order.total))}. View your order: ${viewUrl}`,
    replyTo: settings.contactEmail ?? undefined,
  });

  const adminTo = adminNotificationAddress() ?? settings.contactEmail;
  if (adminTo) {
    await sendEmail({
      to: adminTo,
      subject: `New order ${order.orderNumber} — ${formatMoney(toPesewas(order.total))}`,
      html: emailLayout({
        storeName: settings.storeName,
        preheader: `New paid order ${order.orderNumber}`,
        body: `<p>A new order has been paid.</p>${itemsTable(order)}${deliveryBlock(order)}<p>Customer: ${escapeHtml(order.email)}</p>${emailButton(`${base}/admin/orders/${order.orderNumber}`, "Open in admin")}`,
      }),
      text: `New paid order ${order.orderNumber} (${formatMoney(toPesewas(order.total))}). ${base}/admin/orders/${order.orderNumber}`,
    });
  }
}

/** Sent when an order is marked as shipped in the admin. */
export async function sendOrderShippedEmail(orderId: string): Promise<void> {
  const [order, settings] = await Promise.all([loadOrder(orderId), getStoreSettings()]);
  if (!order) return;
  const tracking = order.trackingNumber
    ? `<p>Carrier: ${escapeHtml(order.carrier ?? "Courier")}<br>Tracking number: <strong>${escapeHtml(order.trackingNumber)}</strong></p>${
        order.trackingUrl && /^https:\/\//i.test(order.trackingUrl) ? emailButton(order.trackingUrl, "Track your parcel") : ""
      }`
    : "";
  await sendEmail({
    to: order.email,
    subject: `Your ${settings.storeName} order ${order.orderNumber} is on its way`,
    html: emailLayout({
      storeName: settings.storeName,
      preheader: "Your order has shipped.",
      body: `<p style="font-family:Georgia,serif;font-size:22px;margin:0 0 12px;">It's on its way, ${escapeHtml(order.firstName)}.</p><p>Your order <strong>${escapeHtml(order.orderNumber)}</strong> has been dispatched.</p>${tracking}${deliveryBlock(order)}`,
    }),
    text: `Your order ${order.orderNumber} has shipped.${order.trackingNumber ? ` Tracking: ${order.trackingNumber}` : ""}`,
    replyTo: settings.contactEmail ?? undefined,
  });
}
