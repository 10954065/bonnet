import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Opaque random tokens for sessions, carts, password resets and guest order
 * access. Only the SHA-256 hash is persisted; the raw token lives in a cookie
 * or an emailed link. A database leak therefore does not leak usable tokens.
 */

/** Returns a URL-safe random token (32 bytes = 256 bits of entropy by default). */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** Constant-time comparison of two equal-format strings. */
export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Human-friendly order number, e.g. AUR-7K3M9Q. Avoids ambiguous characters. */
export function generateOrderNumber(prefix: string): string {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  const bytes = randomBytes(8);
  let suffix = "";
  for (const byte of bytes) suffix += alphabet[byte % alphabet.length];
  return `${prefix}-${suffix}`;
}

/** Unique payment reference for Paystack. Must be unique per transaction attempt. */
export function generatePaymentReference(orderNumber: string): string {
  return `${orderNumber}-${randomBytes(6).toString("hex")}`.toUpperCase();
}
