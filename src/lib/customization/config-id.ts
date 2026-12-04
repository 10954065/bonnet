import "server-only";

import { createHash } from "node:crypto";

/** Crockford base32 — no I, L, O or U, so IDs read clearly over the phone. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * Stable identifier for one exact design: the same product, colour and
 * choices always give the same ID (so identical bonnets share a cart line and
 * staff can match a customer's message to an order), and any change gives a
 * new one.
 */
export function configurationId(productId: string, variantId: string, personalizationKey: string): string {
  const digest = createHash("sha256").update(`${productId}\u0000${variantId}\u0000${personalizationKey}`).digest();
  let out = "";
  for (let i = 0; i < 10; i += 1) out += ALPHABET[digest[i] % 32];
  return `CFG-${out.slice(0, 5)}-${out.slice(5)}`;
}
