import "server-only";

/**
 * Typed, lazily-read server configuration.
 *
 * Optional integrations (Paystack, Resend, Cloudinary) return `null` when they
 * are not configured, so callers can show an honest "not configured" state
 * instead of pretending the integration works.
 */

function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim().length > 0 ? value.trim() : undefined;
}

export function siteUrl(): string {
  const explicit = read("NEXT_PUBLIC_SITE_URL");
  if (explicit) return explicit.replace(/\/$/, "");
  const vercel = read("VERCEL_PROJECT_PRODUCTION_URL") ?? read("VERCEL_URL");
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

/** Whether development sample products should be visible on the storefront. */
export function showSampleData(): boolean {
  const flag = read("SHOW_SAMPLE_DATA");
  if (flag === undefined) return !isProduction();
  return flag === "true";
}

export interface PaystackConfig {
  secretKey: string;
  apiBase: string;
  isLiveKey: boolean;
}

export function paystackConfig(): PaystackConfig | null {
  const secretKey = read("PAYSTACK_SECRET_KEY");
  if (!secretKey) return null;
  return {
    secretKey,
    apiBase: (read("PAYSTACK_API_BASE") ?? "https://api.paystack.co").replace(/\/$/, ""),
    isLiveKey: secretKey.startsWith("sk_live_"),
  };
}

export interface EmailConfig {
  apiKey: string;
  from: string;
  adminNotificationEmail: string | undefined;
}

export function emailConfig(): EmailConfig | null {
  const apiKey = read("RESEND_API_KEY");
  const from = read("EMAIL_FROM");
  if (!apiKey || !from) return null;
  return { apiKey, from, adminNotificationEmail: read("ADMIN_NOTIFICATION_EMAIL") };
}

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
}

export function cloudinaryConfig(): CloudinaryConfig | null {
  const cloudName = read("CLOUDINARY_CLOUD_NAME");
  const apiKey = read("CLOUDINARY_API_KEY");
  const apiSecret = read("CLOUDINARY_API_SECRET");
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret, folder: read("CLOUDINARY_FOLDER") ?? "mandy-hand-made" };
}

/** Secret used by scheduled jobs (e.g. Vercel Cron) to call maintenance endpoints. */
export function cronSecret(): string | undefined {
  return read("CRON_SECRET");
}
