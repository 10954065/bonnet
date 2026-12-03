"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { mergeGuestCartIntoUser, clearCartCookie } from "@/lib/cart/service";
import { getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { emailButton, emailLayout, escapeHtml } from "@/lib/email/templates";
import { siteUrl } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { PASSWORD_MAX_LENGTH, PASSWORD_MIN_LENGTH, getDummyHash, hashPassword, needsRehash, verifyPassword } from "@/lib/security/password";
import { rateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/request";
import { generateToken, hashToken } from "@/lib/security/tokens";

import { safeNextPath } from "./guards";
import { createSession, destroySession, getSessionUser, isStaff, revokeAllSessions } from "./session";

export type AuthFormState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string> }
  | { status: "success"; message: string };

const email = z.string().trim().toLowerCase().max(254).pipe(z.email("Please enter a valid email address."));
const newPassword = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`)
  .max(PASSWORD_MAX_LENGTH, "That password is too long.");

function issuesToFields(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    fields[key] ??= issue.message;
  }
  return fields;
}

const RESET_TTL_MS = 60 * 60 * 1000;
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

async function sendVerificationEmail(userId: string, address: string): Promise<void> {
  const token = generateToken();
  await db.emailVerificationToken.create({
    data: { userId, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + VERIFY_TTL_MS) },
  });
  const settings = await getStoreSettings();
  const url = `${siteUrl()}/account/verify-email?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: address,
    subject: `Confirm your email for ${settings.storeName}`,
    html: emailLayout({
      storeName: settings.storeName,
      preheader: "Confirm your email address.",
      body: `<p style="font-family:Georgia,serif;font-size:22px;margin:0 0 12px;">Welcome.</p><p>Please confirm your email address to link your past orders and keep your account secure.</p>${emailButton(url, "Confirm email")}<p style="font-size:12px;color:#8A786A;">This link expires in 24 hours.</p>`,
    }),
    text: `Confirm your email: ${url}`,
  });
}

// ─── Sign in ─────────────────────────────────────────────────────────────────

const signInSchema = z.object({
  email,
  password: z.string().min(1, "Please enter your password.").max(PASSWORD_MAX_LENGTH),
  next: z.string().optional(),
  area: z.enum(["store", "admin"]).catch("store"),
});

export async function signIn(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = signInSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
    area: formData.get("area") ?? "store",
  });
  if (!parsed.success) return { status: "error", message: "Please check your details.", fieldErrors: issuesToFields(parsed.error) };
  const { password, area } = parsed.data;
  const address = parsed.data.email;

  const ip = await getClientIp();
  const [byIp, byEmail] = await Promise.all([
    rateLimit({ scope: "login-ip", identifier: ip, limit: 25, windowSeconds: 900 }),
    rateLimit({ scope: "login-email", identifier: address, limit: 8, windowSeconds: 900 }),
  ]);
  if (!byIp.ok || !byEmail.ok) {
    return { status: "error", message: "Too many sign-in attempts. Please wait 15 minutes and try again." };
  }

  const user = await db.user.findUnique({ where: { email: address } });
  // Always run a hash comparison so response time doesn't reveal whether the account exists.
  const valid = user ? await verifyPassword(password, user.passwordHash) : (await verifyPassword(password, await getDummyHash()), false);
  if (!user || !valid || !user.isActive) {
    return { status: "error", message: "Incorrect email or password." };
  }
  if (area === "admin" && !isStaff(user)) {
    return { status: "error", message: "This account does not have access to the admin." };
  }

  if (needsRehash(user.passwordHash)) {
    await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } });
  }
  await createSession(user.id);
  await resetRateLimit("login-email", address);
  if (area === "store") {
    await mergeGuestCartIntoUser(user.id).catch((error: unknown) => logger.warn("Cart merge failed", describeError(error)));
  }
  redirect(safeNextPath(parsed.data.next, area === "admin" ? "/admin" : "/account"));
}

// ─── Register ────────────────────────────────────────────────────────────────

const registerSchema = z.object({
  firstName: z.string().trim().min(1, "Please enter your first name.").max(60),
  lastName: z.string().trim().min(1, "Please enter your last name.").max(60),
  email,
  password: newPassword,
  marketingOptIn: z.literal("on").optional(),
  next: z.string().optional(),
});

export async function register(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = registerSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    password: formData.get("password"),
    marketingOptIn: formData.get("marketingOptIn") ?? undefined,
    next: formData.get("next") ?? undefined,
  });
  if (!parsed.success) return { status: "error", message: "Please check your details.", fieldErrors: issuesToFields(parsed.error) };

  const limit = await rateLimit({ scope: "register", identifier: await getClientIp(), limit: 8, windowSeconds: 3600 });
  if (!limit.ok) return { status: "error", message: "Too many attempts. Please try again later." };

  const data = parsed.data;
  const existing = await db.user.findUnique({ where: { email: data.email }, select: { id: true } });
  if (existing) {
    return {
      status: "error",
      message: "An account with this email already exists. Sign in, or reset your password if you've forgotten it.",
      fieldErrors: { email: "Already registered." },
    };
  }

  const user = await db.user.create({
    data: {
      email: data.email,
      name: `${data.firstName} ${data.lastName}`,
      passwordHash: await hashPassword(data.password),
      profile: { create: { firstName: data.firstName, lastName: data.lastName, marketingOptIn: data.marketingOptIn === "on" } },
    },
  });
  await createSession(user.id);
  await mergeGuestCartIntoUser(user.id).catch((error: unknown) => logger.warn("Cart merge failed", describeError(error)));
  await sendVerificationEmail(user.id, user.email).catch((error: unknown) => logger.warn("Verification email failed", describeError(error)));
  redirect(safeNextPath(data.next, "/account"));
}

// ─── Sign out ────────────────────────────────────────────────────────────────

export async function signOut(): Promise<void> {
  const user = await getSessionUser();
  await destroySession();
  await clearCartCookie();
  redirect(user && isStaff(user) ? "/admin/login" : "/");
}

// ─── Password reset ──────────────────────────────────────────────────────────

export async function requestPasswordReset(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = email.safeParse(formData.get("email"));
  if (!parsed.success) return { status: "error", message: "Please enter a valid email address.", fieldErrors: { email: "Invalid email." } };

  const generic: AuthFormState = {
    status: "success",
    message: "If an account exists for that email, we've sent a link to reset your password. It expires in one hour.",
  };
  const [byIp, byEmail] = await Promise.all([
    rateLimit({ scope: "reset-ip", identifier: await getClientIp(), limit: 10, windowSeconds: 3600 }),
    rateLimit({ scope: "reset-email", identifier: parsed.data, limit: 3, windowSeconds: 3600 }),
  ]);
  if (!byIp.ok) return { status: "error", message: "Too many attempts. Please try again later." };
  if (!byEmail.ok) return generic;

  const user = await db.user.findUnique({ where: { email: parsed.data }, select: { id: true, email: true, isActive: true } });
  if (!user || !user.isActive) return generic;

  const token = generateToken();
  await db.passwordResetToken.create({
    data: { userId: user.id, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + RESET_TTL_MS) },
  });
  const settings = await getStoreSettings();
  const url = `${siteUrl()}/account/reset-password?token=${encodeURIComponent(token)}`;
  await sendEmail({
    to: user.email,
    subject: `Reset your ${settings.storeName} password`,
    html: emailLayout({
      storeName: settings.storeName,
      preheader: "Reset your password.",
      body: `<p>We received a request to reset the password for ${escapeHtml(user.email)}.</p>${emailButton(url, "Choose a new password")}<p style="font-size:12px;color:#8A786A;">This link expires in one hour. If you didn't ask for this, you can ignore this email.</p>`,
    }),
    text: `Reset your password: ${url} (expires in one hour)`,
  });
  return generic;
}

const resetSchema = z
  .object({ token: z.string().min(20).max(128), password: newPassword, confirm: z.string() })
  .refine((value) => value.password === value.confirm, { path: ["confirm"], message: "Passwords don't match." });

export async function resetPassword(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const parsed = resetSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) return { status: "error", message: "Please check your details.", fieldErrors: issuesToFields(parsed.error) };

  const record = await db.passwordResetToken.findUnique({ where: { tokenHash: hashToken(parsed.data.token) } });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return { status: "error", message: "This reset link is invalid or has expired. Please request a new one." };
  }

  await db.$transaction([
    db.user.update({ where: { id: record.userId }, data: { passwordHash: await hashPassword(parsed.data.password) } }),
    db.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
    db.passwordResetToken.deleteMany({ where: { userId: record.userId, usedAt: null } }),
  ]);
  await revokeAllSessions(record.userId);
  await createSession(record.userId);
  redirect("/account");
}

// ─── Email verification ──────────────────────────────────────────────────────

export async function verifyEmail(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const token = z.string().min(20).max(128).safeParse(formData.get("token"));
  if (!token.success) return { status: "error", message: "This link is invalid." };

  const record = await db.emailVerificationToken.findUnique({ where: { tokenHash: hashToken(token.data) } });
  if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
    return { status: "error", message: "This link is invalid or has expired. Sign in to request a new one." };
  }
  const user = await db.user.update({
    where: { id: record.userId },
    data: { emailVerifiedAt: new Date() },
    select: { id: true, email: true },
  });
  await db.emailVerificationToken.update({ where: { id: record.id }, data: { usedAt: new Date() } });
  // Now that the address is proven, link earlier guest orders placed with it.
  await db.order.updateMany({ where: { email: user.email, userId: null }, data: { userId: user.id } });
  return { status: "success", message: "Thank you — your email is confirmed and your past orders are now in your account." };
}

export async function resendVerification(): Promise<AuthFormState> {
  const user = await getSessionUser();
  if (!user) return { status: "error", message: "Please sign in." };
  if (user.emailVerified) return { status: "success", message: "Your email is already confirmed." };
  const limit = await rateLimit({ scope: "verify-resend", identifier: user.id, limit: 3, windowSeconds: 3600 });
  if (!limit.ok) return { status: "error", message: "Please wait before requesting another email." };
  await sendVerificationEmail(user.id, user.email);
  return { status: "success", message: "We've sent a new confirmation link." };
}
