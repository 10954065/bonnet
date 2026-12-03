import { describe, expect, it } from "vitest";

import { hashPassword, needsRehash, verifyPassword } from "@/lib/security/password";
import {
  generateOrderNumber,
  generatePaymentReference,
  generateToken,
  hashToken,
  safeEqual,
} from "@/lib/security/tokens";

describe("password hashing", () => {
  it("verifies the correct password and rejects others", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash.startsWith("scrypt$")).toBe(true);
    await expect(verifyPassword("correct horse battery", hash)).resolves.toBe(true);
    await expect(verifyPassword("wrong horse battery", hash)).resolves.toBe(false);
  });

  it("produces unique salts", async () => {
    const [a, b] = await Promise.all([hashPassword("same-password-1"), hashPassword("same-password-1")]);
    expect(a).not.toBe(b);
  });

  it("rejects malformed hashes without throwing", async () => {
    await expect(verifyPassword("anything-at-all", "not-a-hash")).resolves.toBe(false);
    expect(needsRehash("not-a-hash")).toBe(true);
  });

  it("refuses passwords outside the length policy", async () => {
    await expect(hashPassword("short")).rejects.toThrow();
  });
});

describe("tokens", () => {
  it("generates URL-safe random tokens", () => {
    const token = generateToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(generateToken()).not.toBe(token);
  });

  it("hashes tokens deterministically", () => {
    expect(hashToken("abc")).toBe(hashToken("abc"));
    expect(hashToken("abc")).toHaveLength(64);
  });

  it("compares strings safely", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });

  it("creates readable order numbers and unique payment references", () => {
    const orderNumber = generateOrderNumber("AUR");
    expect(orderNumber).toMatch(/^AUR-[A-Z2-9]{8}$/);
    expect(generatePaymentReference(orderNumber)).not.toBe(generatePaymentReference(orderNumber));
  });
});
