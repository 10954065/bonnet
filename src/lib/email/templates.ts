import { brand } from "@/config/brand";

/**
 * Plain, inline-styled HTML email templates (email clients ignore most CSS).
 * Every dynamic value passes through `escapeHtml`.
 */

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const colors = brand.colors;

export function emailLayout({
  storeName,
  preheader,
  body,
  footerNote,
}: {
  storeName: string;
  preheader: string;
  body: string;
  footerNote?: string;
}): string {
  return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(storeName)}</title></head>
<body style="margin:0;padding:0;background:${colors.ivory};color:${colors.espresso};font-family:Helvetica,Arial,sans-serif;">
<span style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.ivory};">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${colors.line};">
<tr><td align="center" style="padding:36px 32px 12px;font-family:Georgia,'Times New Roman',serif;font-size:28px;letter-spacing:10px;color:${colors.espresso};">${escapeHtml(storeName)}</td></tr>
<tr><td style="padding:12px 32px 36px;font-size:15px;line-height:1.65;color:${colors.espresso};">${body}</td></tr>
</table>
<p style="max-width:560px;margin:20px auto 0;font-size:12px;line-height:1.6;color:${colors.taupe};text-align:center;">${footerNote ? escapeHtml(footerNote) : escapeHtml(brand.descriptor)}</p>
</td></tr></table>
</body></html>`;
}

export function emailButton(href: string, label: string): string {
  return `<a href="${escapeHtml(href)}" style="display:inline-block;margin:20px 0 8px;padding:14px 28px;background:${colors.espresso};color:${colors.cream};text-decoration:none;font-size:12px;letter-spacing:3px;text-transform:uppercase;">${escapeHtml(label)}</a>`;
}

export function newsletterWelcomeEmail({
  storeName,
  siteUrl,
  unsubscribeUrl,
}: {
  storeName: string;
  siteUrl: string;
  unsubscribeUrl: string;
}) {
  const subject = `Welcome to ${storeName}`;
  const html = emailLayout({
    storeName,
    preheader: "Thank you for joining the list.",
    body: `<p style="font-family:Georgia,serif;font-size:22px;margin:0 0 16px;">Welcome to the list.</p>
<p>Thank you for joining. We will share new arrivals, exclusive offers and little moments of beauty — never too often.</p>
${emailButton(`${siteUrl}/shop`, "Discover the collection")}
<p style="font-size:12px;color:${colors.taupe};margin-top:28px;">Changed your mind? <a href="${escapeHtml(unsubscribeUrl)}" style="color:${colors.taupe};">Unsubscribe</a> at any time.</p>`,
  });
  const text = `Welcome to the list.\n\nThank you for joining ${storeName}. Discover the collection: ${siteUrl}/shop\n\nUnsubscribe: ${unsubscribeUrl}`;
  return { subject, html, text };
}
