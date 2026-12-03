"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { GHANA_REGIONS } from "@/config/store";
import type { AuthFormState } from "@/lib/auth/actions";
import { getSessionUser, revokeAllSessions, createSession } from "@/lib/auth/session";
import { normalizeGhanaPhone } from "@/lib/checkout/schema";
import { db } from "@/lib/db";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, hashPassword, verifyPassword } from "@/lib/security/password";
import { rateLimit } from "@/lib/security/rate-limit";

const phone = z
  .string()
  .trim()
  .transform((value, context) => {
    if (value === "") return null;
    const normalized = normalizeGhanaPhone(value);
    if (!normalized) {
      context.addIssue({ code: "custom", message: "Enter a valid Ghanaian phone number." });
      return z.NEVER;
    }
    return normalized;
  });

function fields(error: z.ZodError): Record<string, string> {
  return Object.fromEntries(error.issues.map((issue) => [String(issue.path[0]), issue.message]));
}

async function currentUserOrError() {
  const user = await getSessionUser();
  return user;
}

const profileSchema = z.object({
  firstName: z.string().trim().min(1, "Required").max(60),
  lastName: z.string().trim().min(1, "Required").max(60),
  phone,
  marketingOptIn: z.literal("on").optional(),
});

export async function updateProfile(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const user = await currentUserOrError();
  if (!user) return { status: "error", message: "Please sign in again." };
  const parsed = profileSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phone: formData.get("phone") ?? "",
    marketingOptIn: formData.get("marketingOptIn") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: "Please check your details.", fieldErrors: fields(parsed.error) };
  const { firstName, lastName } = parsed.data;
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { name: `${firstName} ${lastName}` } }),
    db.customerProfile.upsert({
      where: { userId: user.id },
      update: { firstName, lastName, phone: parsed.data.phone, marketingOptIn: parsed.data.marketingOptIn === "on" },
      create: { userId: user.id, firstName, lastName, phone: parsed.data.phone, marketingOptIn: parsed.data.marketingOptIn === "on" },
    }),
  ]);
  revalidatePath("/account");
  return { status: "success", message: "Your details have been saved." };
}

const passwordSchema = z
  .object({
    current: z.string().min(1, "Enter your current password.").max(PASSWORD_MAX_LENGTH),
    password: z.string().min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`).max(PASSWORD_MAX_LENGTH),
    confirm: z.string(),
  })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "Passwords don't match." });

export async function changePassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const user = await currentUserOrError();
  if (!user) return { status: "error", message: "Please sign in again." };
  const parsed = passwordSchema.safeParse({
    current: formData.get("current"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { status: "error", message: "Please check the fields.", fieldErrors: fields(parsed.error) };

  const limit = await rateLimit({ scope: "change-password", identifier: user.id, limit: 6, windowSeconds: 900 });
  if (!limit.ok) return { status: "error", message: "Too many attempts. Please try again later." };

  const record = await db.user.findUniqueOrThrow({ where: { id: user.id }, select: { passwordHash: true } });
  if (!(await verifyPassword(parsed.data.current, record.passwordHash))) {
    return { status: "error", message: "Your current password is incorrect.", fieldErrors: { current: "Incorrect password." } };
  }
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
  // Sign out every other device, keep this one signed in.
  await revokeAllSessions(user.id);
  await createSession(user.id);
  return { status: "success", message: "Your password has been changed. Other devices have been signed out." };
}

const addressSchema = z.object({
  id: z.string().max(40).optional(),
  label: z.string().trim().max(40).optional(),
  firstName: z.string().trim().min(1, "Required").max(60),
  lastName: z.string().trim().min(1, "Required").max(60),
  phone: phone.pipe(z.string({ error: "Required" })),
  region: z.enum(GHANA_REGIONS, { error: "Choose a region." }),
  city: z.string().trim().min(2, "Required").max(80),
  addressLine: z.string().trim().min(5, "Enter a full address.").max(200),
  instructions: z.string().trim().max(300).optional(),
  isDefault: z.literal("on").optional(),
});

export async function saveAddress(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const user = await currentUserOrError();
  if (!user) return { status: "error", message: "Please sign in again." };
  const parsed = addressSchema.safeParse({
    id: formData.get("id") || undefined,
    label: formData.get("label") || undefined,
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phone: formData.get("phone") ?? "",
    region: formData.get("region"),
    city: formData.get("city"),
    addressLine: formData.get("addressLine"),
    instructions: formData.get("instructions") || undefined,
    isDefault: formData.get("isDefault") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: "Please check the address.", fieldErrors: fields(parsed.error) };
  const { id, isDefault, ...data } = parsed.data;

  const count = await db.address.count({ where: { userId: user.id } });
  if (!id && count >= 10) return { status: "error", message: "You can save up to 10 addresses." };
  const makeDefault = isDefault === "on" || count === 0;

  await db.$transaction(async (tx) => {
    if (makeDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
    if (id) {
      const updated = await tx.address.updateMany({ where: { id, userId: user.id }, data: { ...data, isDefault: makeDefault } });
      if (updated.count !== 1) throw new Error("Address not found");
    } else {
      await tx.address.create({ data: { ...data, userId: user.id, isDefault: makeDefault } });
    }
  });
  revalidatePath("/account/addresses");
  return { status: "success", message: "Address saved." };
}

export async function deleteAddress(addressId: string): Promise<AuthFormState> {
  const user = await currentUserOrError();
  if (!user) return { status: "error", message: "Please sign in again." };
  await db.address.deleteMany({ where: { id: String(addressId).slice(0, 40), userId: user.id } });
  revalidatePath("/account/addresses");
  return { status: "success", message: "Address removed." };
}
