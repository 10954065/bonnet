import "server-only";

import { emailConfig } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";

export interface EmailMessage {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export type SendResult = { sent: true; id: string } | { sent: false; reason: "not-configured" | "failed" };

/**
 * Sends a transactional email through the Resend HTTP API.
 * Returns `{ sent: false, reason: "not-configured" }` when RESEND_API_KEY /
 * EMAIL_FROM are missing — callers must never assume an email went out.
 */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const config = emailConfig();
  if (!config) {
    logger.warn("Email not sent: Resend is not configured", { subject: message.subject });
    return { sent: false, reason: "not-configured" };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.from,
        to: Array.isArray(message.to) ? message.to : [message.to],
        subject: message.subject,
        html: message.html,
        text: message.text,
        ...(message.replyTo ? { reply_to: message.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      logger.error("Resend rejected email", { status: response.status, subject: message.subject });
      return { sent: false, reason: "failed" };
    }
    const body = (await response.json()) as { id?: string };
    return { sent: true, id: body.id ?? "" };
  } catch (error) {
    logger.error("Email send failed", { subject: message.subject, ...describeError(error) });
    return { sent: false, reason: "failed" };
  }
}

export function adminNotificationAddress(): string | undefined {
  return emailConfig()?.adminNotificationEmail;
}
