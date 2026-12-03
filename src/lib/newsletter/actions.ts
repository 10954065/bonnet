"use server";

import { after } from "next/server";
import { z } from "zod";

import { getSection, getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { newsletterWelcomeEmail } from "@/lib/email/templates";
import { siteUrl } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { rateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/request";
import { generateToken } from "@/lib/security/tokens";

export type NewsletterState =
  | { status: "idle" }
  | { status: "success"; message: string }
  | { status: "error"; message: string; fieldErrors?: { email?: string; consent?: string } };

const subscribeSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "That email address is too long.")
    .pipe(z.email("Please enter a valid email address.")),
  consent: z.literal("on", { error: "Please confirm you would like to receive our emails." }),
  source: z.enum(["homepage", "footer"]).catch("homepage"),
  /** Honeypot — real visitors never see or fill this field. */
  company: z.string().max(0).optional().or(z.literal("")),
});

export async function subscribeToNewsletter(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const parsed = subscribeSchema.safeParse({
    email: formData.get("email") ?? "",
    consent: formData.get("consent") ?? undefined,
    source: formData.get("source") ?? "homepage",
    company: formData.get("company") ?? "",
  });

  const { content } = await getSection("newsletter");

  if (!parsed.success) {
    const issues = parsed.error.issues;
    // A filled honeypot means a bot: report success without storing anything.
    if (issues.some((issue) => issue.path[0] === "company")) {
      return { status: "success", message: content.successMessage };
    }
    return {
      status: "error",
      message: "Please check the highlighted fields.",
      fieldErrors: {
        email: issues.find((issue) => issue.path[0] === "email")?.message,
        consent: issues.find((issue) => issue.path[0] === "consent")?.message,
      },
    };
  }

  const ip = await getClientIp();
  const limit = await rateLimit({ scope: "newsletter", identifier: ip, limit: 5, windowSeconds: 600 });
  if (!limit.ok) {
    return { status: "error", message: "Too many attempts. Please try again in a few minutes." };
  }

  const { email, source } = parsed.data;

  try {
    const existing = await db.newsletterSubscriber.findUnique({ where: { email } });

    if (existing?.status === "SUBSCRIBED") {
      // Same response as a new sign-up: never reveal whether an address is already subscribed.
      return { status: "success", message: content.successMessage };
    }

    const subscriber = existing
      ? await db.newsletterSubscriber.update({
          where: { email },
          data: { status: "SUBSCRIBED", consentText: content.consentText, consentAt: new Date(), source },
        })
      : await db.newsletterSubscriber.create({
          data: { email, consentText: content.consentText, source, unsubscribeToken: generateToken(24) },
        });

    after(async () => {
      const settings = await getStoreSettings();
      const base = siteUrl();
      const message = newsletterWelcomeEmail({
        storeName: settings.storeName,
        siteUrl: base,
        unsubscribeUrl: `${base}/newsletter/unsubscribe?token=${encodeURIComponent(subscriber.unsubscribeToken)}`,
      });
      await sendEmail({ to: email, ...message });
    });

    return { status: "success", message: content.successMessage };
  } catch (error) {
    logger.error("Newsletter subscription failed", describeError(error));
    return { status: "error", message: "We couldn't add you just now. Please try again shortly." };
  }
}

export type UnsubscribeState = { status: "idle" | "done" | "invalid" };

const unsubscribeSchema = z.object({ token: z.string().min(16).max(128) });

export async function unsubscribeFromNewsletter(_prev: UnsubscribeState, formData: FormData): Promise<UnsubscribeState> {
  const parsed = unsubscribeSchema.safeParse({ token: formData.get("token") });
  if (!parsed.success) return { status: "invalid" };

  const result = await db.newsletterSubscriber.updateMany({
    where: { unsubscribeToken: parsed.data.token },
    data: { status: "UNSUBSCRIBED" },
  });
  return { status: result.count > 0 ? "done" : "invalid" };
}
