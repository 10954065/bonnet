"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { adminForAction } from "@/lib/admin/auth";
import { checkbox, invalid, money, optionalMoney, optionalText, read, type AdminFormState } from "@/lib/admin/form";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";

const optionalInt = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .pipe(z.union([z.null(), z.string().regex(/^\d{1,7}$/, "Enter a whole number.").transform(Number).pipe(z.number().int().min(1, "Must be at least 1."))]));

const optionalDate = z
  .string()
  .trim()
  .transform((value) => (value === "" ? null : value))
  .nullable()
  .pipe(z.union([z.null(), z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/, "Pick a date.").transform((value) => new Date(value.length === 10 ? `${value}T00:00:00Z` : `${value}:00Z`))]));

const discountSchema = z
  .object({
    id: z.string().max(40).optional(),
    code: z
      .string()
      .transform((value) => value.trim().toUpperCase().replace(/\s+/g, ""))
      .pipe(z.string().min(3, "Use at least 3 characters.").max(32).regex(/^[A-Z0-9_-]+$/, "Letters, numbers, dashes and underscores only.")),
    description: optionalText(200),
    type: z.enum(["PERCENTAGE", "FIXED"]),
    value: money,
    minSubtotal: optionalMoney,
    maxUses: optionalInt,
    maxUsesPerCustomer: optionalInt,
    startsAt: optionalDate,
    expiresAt: optionalDate,
    isActive: checkbox,
  })
  .refine((value) => value.value > 0, { path: ["value"], message: "Must be more than 0." })
  .refine((value) => value.type !== "PERCENTAGE" || value.value <= 100, { path: ["value"], message: "A percentage can't exceed 100." })
  .refine((value) => !value.startsAt || !value.expiresAt || value.expiresAt > value.startsAt, { path: ["expiresAt"], message: "Must be after the start date." });

export async function saveDiscount(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await adminForAction();
  if (!auth.ok) return auth.state;
  const parsed = discountSchema.safeParse({
    id: read(formData, "id") || undefined,
    code: read(formData, "code"),
    description: read(formData, "description"),
    type: read(formData, "type"),
    value: read(formData, "value"),
    minSubtotal: read(formData, "minSubtotal"),
    maxUses: read(formData, "maxUses"),
    maxUsesPerCustomer: read(formData, "maxUsesPerCustomer"),
    startsAt: read(formData, "startsAt"),
    expiresAt: read(formData, "expiresAt"),
    isActive: read(formData, "isActive"),
  });
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...data } = parsed.data;
  try {
    const saved = id ? await db.discount.update({ where: { id }, data }) : await db.discount.create({ data });
    await logActivity({ user: auth.user, action: id ? "discount.update" : "discount.create", entityType: "Discount", entityId: saved.id, summary: saved.code });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { status: "error", message: "That code already exists.", fieldErrors: { code: "Already exists." } };
    }
    throw error;
  }
  revalidatePath("/admin/discounts");
  return { status: "success", message: id ? "Discount saved." : "Discount created." };
}

/** Removes an unused code; codes already used on orders are switched off so order history stays intact. */
export async function deleteDiscount(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await adminForAction();
  if (!auth.ok) return auth.state;
  const id = read(formData, "id").slice(0, 40);
  const discount = await db.discount.findUnique({ where: { id }, select: { code: true, _count: { select: { orders: true } } } });
  if (!discount) return { status: "error", message: "Discount not found." };
  if (discount._count.orders > 0) {
    await db.discount.update({ where: { id }, data: { isActive: false } });
  } else {
    await db.discount.delete({ where: { id } });
  }
  await logActivity({ user: auth.user, action: "discount.delete", entityType: "Discount", entityId: id, summary: discount.code });
  revalidatePath("/admin/discounts");
  return { status: "success", message: discount._count.orders > 0 ? "This code has been used, so it was switched off instead." : "Discount deleted." };
}
