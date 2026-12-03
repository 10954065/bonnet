import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { paystackConfig, type PaystackConfig } from "@/lib/env";

/**
 * Paystack integration (server only).
 * - Transactions are initialised server-side with the amount the server computed.
 * - Payment is only ever trusted after calling Paystack's verify endpoint.
 * - Webhooks are authenticated with an HMAC-SHA512 signature of the raw body.
 * Docs: https://paystack.com/docs/api/transaction/
 */

export class PaystackNotConfiguredError extends Error {
  constructor() {
    super("Online payment is not configured yet. Please contact us to complete your order.");
    this.name = "PaystackNotConfiguredError";
  }
}

export class PaystackRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaystackRequestError";
  }
}

function requireConfig(): PaystackConfig {
  const config = paystackConfig();
  if (!config) throw new PaystackNotConfiguredError();
  return config;
}

const envelope = <T extends z.ZodType>(data: T) =>
  z.object({ status: z.boolean(), message: z.string().optional(), data: data.optional().nullable() });

const initializeData = z.object({
  authorization_url: z.url(),
  access_code: z.string(),
  reference: z.string(),
});

const verifyData = z.object({
  id: z.union([z.number(), z.string()]).optional(),
  status: z.string(),
  reference: z.string(),
  amount: z.number().int(),
  currency: z.string(),
  paid_at: z.string().nullable().optional(),
  channel: z.string().nullable().optional(),
  gateway_response: z.string().nullable().optional(),
});

export type PaystackVerification = z.infer<typeof verifyData>;

async function paystackFetch<T extends z.ZodType>(path: string, init: RequestInit, schema: T): Promise<z.infer<T>> {
  const config = requireConfig();
  let response: Response;
  try {
    response = await fetch(`${config.apiBase}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch {
    throw new PaystackRequestError("Could not reach the payment provider. Please try again.");
  }

  const json: unknown = await response.json().catch(() => null);
  const parsed = envelope(schema).safeParse(json);
  if (!response.ok || !parsed.success || !parsed.data.status || !parsed.data.data) {
    const message = parsed.success ? parsed.data.message : undefined;
    throw new PaystackRequestError(message ?? `Payment provider error (${response.status}).`);
  }
  return parsed.data.data as z.infer<T>;
}

export interface InitializeInput {
  email: string;
  amountPesewas: number;
  reference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}

export async function initializeTransaction(input: InitializeInput) {
  if (!Number.isSafeInteger(input.amountPesewas) || input.amountPesewas <= 0) {
    throw new PaystackRequestError("Invalid payment amount.");
  }
  return paystackFetch(
    "/transaction/initialize",
    {
      method: "POST",
      body: JSON.stringify({
        email: input.email,
        amount: input.amountPesewas,
        currency: "GHS",
        reference: input.reference,
        callback_url: input.callbackUrl,
        metadata: { ...input.metadata, cancel_action: input.callbackUrl },
      }),
    },
    initializeData,
  );
}

export async function verifyTransaction(reference: string): Promise<PaystackVerification> {
  return paystackFetch(`/transaction/verify/${encodeURIComponent(reference)}`, { method: "GET" }, verifyData);
}

/** Validates the `x-paystack-signature` header against the raw request body. */
export function isValidWebhookSignature(rawBody: string, signature: string | null, secretKey?: string): boolean {
  const key = secretKey ?? paystackConfig()?.secretKey;
  if (!key || !signature) return false;
  const expected = createHmac("sha512", key).update(rawBody, "utf8").digest("hex");
  const provided = Buffer.from(signature, "utf8");
  const computed = Buffer.from(expected, "utf8");
  return provided.length === computed.length && timingSafeEqual(provided, computed);
}

export function isPaystackConfigured(): boolean {
  return paystackConfig() !== null;
}
