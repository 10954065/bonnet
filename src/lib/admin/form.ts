import { z } from "zod";

/** Result shape shared by admin form actions (compatible with useActionState). */
export type AdminFormState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | { status: "success"; message: string; redirectTo?: string };

export const IDLE: AdminFormState = { status: "idle" };

/** First message per top-level field, e.g. { price: "Required" }. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "form";
    fields[key] ??= issue.message;
  }
  return fields;
}

export function invalid(error: z.ZodError, message = "Please check the highlighted fields."): AdminFormState {
  return { status: "error", message, fieldErrors: fieldErrors(error) };
}

// ─── Reusable field schemas (FormData strings → typed values) ───────────────

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .optional()
    .transform((value) => value ?? null);

export const requiredText = (max: number, message = "Required") => z.string().trim().min(1, message).max(max);

export const slugField = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Required")
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and single hyphens.");

/** A GH₵ amount typed by an admin, e.g. "189.50". */
export const money = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount like 180 or 180.50.")
  .transform(Number);

export const optionalMoney = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .pipe(z.union([z.null(), z.string().regex(/^\d{1,9}(\.\d{1,2})?$/, "Enter an amount like 180 or 180.50.").transform(Number)]));

export const intField = (min: number, max: number) =>
  z
    .string()
    .trim()
    .regex(/^-?\d+$/, "Enter a whole number.")
    .transform(Number)
    .pipe(z.number().int().min(min).max(max));

export const checkbox = z
  .union([z.literal("on"), z.literal("true"), z.literal(""), z.null(), z.undefined()])
  .transform((value) => value === "on" || value === "true");

/** Relative path or https URL — used for links and image sources. */
export const safeUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => value === "" || value.startsWith("/") || /^https:\/\//i.test(value), "Use a relative path or an https:// link.")
  .transform((value) => (value === "" ? null : value));

/** Reads a FormData field as a string ("" when absent). */
export function read(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** Hosts next/image is configured to optimise (see next.config.ts `images.remotePatterns`). */
export const IMAGE_HOSTS = ["images.unsplash.com", "res.cloudinary.com"] as const;

/** Uploaded (/uploads, /images) or an https link on an allowed image host. */
export function isAllowedImageUrl(value: string): boolean {
  if (/^\/(uploads|images)\/[\w./-]+$/.test(value)) return true;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && (IMAGE_HOSTS as readonly string[]).includes(url.hostname);
  } catch {
    return false;
  }
}
