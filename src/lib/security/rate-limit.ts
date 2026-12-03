import "server-only";

import { db } from "@/lib/db";

import { hashToken } from "./tokens";

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface RateLimitOptions {
  /** Logical action, e.g. "login" or "newsletter". */
  scope: string;
  /** Who is acting — an IP address, email or user id. Hashed before storage. */
  identifier: string;
  limit: number;
  windowSeconds: number;
}

/**
 * Fixed-window rate limiter backed by Postgres, so limits hold across
 * serverless instances. A single atomic upsert increments the counter and
 * resets it when the window has elapsed.
 */
export async function rateLimit({ scope, identifier, limit, windowSeconds }: RateLimitOptions): Promise<RateLimitResult> {
  const key = `${scope}:${hashToken(identifier.toLowerCase())}`;

  const rows = await db.$queryRaw<{ count: number; resetAt: Date }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + (${windowSeconds} * interval '1 second'))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now() THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count", "resetAt"
  `;

  // Opportunistic cleanup of expired windows (~1% of calls).
  if (Math.random() < 0.01) {
    await db.rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
  }

  const { count, resetAt } = rows[0];
  const retryAfterSeconds = Math.max(0, Math.ceil((resetAt.getTime() - Date.now()) / 1000));
  return { ok: count <= limit, remaining: Math.max(0, limit - count), retryAfterSeconds };
}

/** Clears a limiter, e.g. after a successful login. */
export async function resetRateLimit(scope: string, identifier: string): Promise<void> {
  const key = `${scope}:${hashToken(identifier.toLowerCase())}`;
  await db.rateLimit.deleteMany({ where: { key } });
}
