"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { adminForAction } from "@/lib/admin/auth";
import { checkbox, invalid, isAllowedImageUrl, optionalMoney, optionalText, read, requiredText, type AdminFormState } from "@/lib/admin/form";
import { TAGS } from "@/lib/cache-tags";
import { db } from "@/lib/db";

const httpsOrEmpty = z
  .string()
  .trim()
  .max(300)
  .refine((value) => value === "" || /^https:\/\/[^\s]+$/i.test(value), "Use a full https:// link.")
  .transform((value) => (value === "" ? null : value));

const settingsSchema = z.object({
  storeName: requiredText(60),
  descriptor: optionalText(120),
  tagline: optionalText(120),
  description: optionalText(300),
  logoUrl: z
    .string()
    .trim()
    .max(1000)
    .transform((value) => (value === "" ? null : value))
    .nullable()
    .refine((value) => value === null || isAllowedImageUrl(value), "Upload the logo or use a Cloudinary link."),
  contactEmail: z.union([z.literal("").transform(() => null), z.email("Enter a valid email.").max(200)]),
  contactPhone: optionalText(40),
  whatsappNumber: z
    .string()
    .trim()
    .transform((value) => value.replace(/\D/g, ""))
    .pipe(z.union([z.literal("").transform(() => null), z.string().regex(/^233\d{9}$/, "Use the international format, e.g. 233241234567.")])),
  businessAddress: optionalText(200),
  instagramUrl: httpsOrEmpty,
  tiktokUrl: httpsOrEmpty,
  facebookUrl: httpsOrEmpty,
  announcementEnabled: checkbox,
  announcementMessages: z
    .string()
    .max(1000)
    .transform((value) => value.split("\n").map((line) => line.trim()).filter(Boolean))
    .pipe(z.array(z.string().max(120, "Keep each message under 120 characters.")).max(5, "Up to 5 messages.")),
  freeDeliveryThreshold: optionalMoney,
  pickupEnabled: checkbox,
  pickupAddress: optionalText(300),
  taxEnabled: checkbox,
  taxRate: z.coerce.number().min(0, "Can't be negative.").max(50, "That rate looks too high."),
  taxInclusive: checkbox,
  taxLabel: optionalText(40),
});

export async function saveSettings(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await adminForAction();
  if (!auth.ok) return auth.state;
  const fields = Object.fromEntries(Object.keys(settingsSchema.shape).map((key) => [key, read(formData, key)]));
  const parsed = settingsSchema.safeParse({ ...fields, taxRate: read(formData, "taxRate") || "0" });
  if (!parsed.success) return invalid(parsed.error);

  await db.storeSettings.upsert({ where: { id: "default" }, update: parsed.data, create: { id: "default", ...parsed.data } });
  updateTag(TAGS.settings);
  revalidatePath("/admin/settings");
  await logActivity({ user: auth.user, action: "settings.update", entityType: "StoreSettings", entityId: "default", summary: "Store settings updated" });
  return { status: "success", message: "Settings saved — the storefront is updated." };
}

const zoneSchema = z.object({
  id: z.string().min(1).max(40),
  method: z.enum(["LOCAL", "NATIONWIDE"]),
  fee: z
    .string()
    .trim()
    .regex(/^\d{1,6}(\.\d{1,2})?$/, "Enter a fee like 35 or 35.50.")
    .transform(Number),
  etaLabel: optionalText(60),
  isActive: z.boolean(),
});

export async function saveDeliveryZones(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await adminForAction();
  if (!auth.ok) return auth.state;
  let raw: unknown;
  try {
    raw = JSON.parse(read(formData, "zones") || "[]");
  } catch {
    return { status: "error", message: "Please reload and try again." };
  }
  const parsed = z.array(zoneSchema).max(30).safeParse(raw);
  if (!parsed.success) return invalid(parsed.error, parsed.error.issues[0]?.message ?? "Please check the delivery fees.");

  await db.$transaction(parsed.data.map(({ id, ...data }) => db.deliveryZone.update({ where: { id }, data })));
  updateTag(TAGS.delivery);
  revalidatePath("/admin/settings");
  await logActivity({ user: auth.user, action: "delivery.update", entityType: "DeliveryZone", summary: "Delivery fees updated" });
  return { status: "success", message: "Delivery fees saved." };
}

const teamSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter the email of an existing account.")),
  role: z.enum(["CUSTOMER", "STAFF", "ADMIN"]),
});

/** Grants or removes admin access for an existing account. Admins can't change their own role. */
export async function setTeamRole(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await adminForAction();
  if (!auth.ok) return auth.state;
  const parsed = teamSchema.safeParse({ email: read(formData, "email"), role: read(formData, "role") });
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.email === auth.user.email) return { status: "error", message: "You can't change your own access." };

  const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, role: true } });
  if (!user) return { status: "error", message: "No account uses that email. Ask them to create an account on the shop first." };

  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { role: parsed.data.role } }),
    // Changing access signs them out everywhere, so the new role applies immediately.
    db.session.deleteMany({ where: { userId: user.id } }),
  ]);
  await logActivity({ user: auth.user, action: "team.role", entityType: "User", entityId: user.id, summary: `${parsed.data.email}: ${user.role} → ${parsed.data.role}` });
  revalidatePath("/admin/settings");
  return { status: "success", message: parsed.data.role === "CUSTOMER" ? "Admin access removed." : `Access granted as ${parsed.data.role.toLowerCase()}.` };
}
