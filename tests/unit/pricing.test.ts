import { describe, expect, it } from "vitest";

import {
  NO_TAX,
  calculateDiscount,
  checkDiscountEligibility,
  computeTotals,
  type DiscountRule,
  type DiscountState,
} from "@/lib/pricing";

const lines = [
  { unitPricePesewas: 18000, quantity: 2 }, // 360.00
  { unitPricePesewas: 5500, quantity: 1 }, //   55.00
];

const tenPercent: DiscountRule = { code: "TEN", type: "PERCENTAGE", value: 10, minSubtotalPesewas: null };

describe("computeTotals", () => {
  it("sums lines and adds the delivery fee", () => {
    const totals = computeTotals({ lines, discount: null, deliveryFeePesewas: 3500, freeDeliveryThresholdPesewas: null, tax: NO_TAX });
    expect(totals.subtotalPesewas).toBe(41500);
    expect(totals.deliveryFeePesewas).toBe(3500);
    expect(totals.totalPesewas).toBe(45000);
  });

  it("applies percentage discounts before delivery", () => {
    const totals = computeTotals({ lines, discount: tenPercent, deliveryFeePesewas: 3500, freeDeliveryThresholdPesewas: null, tax: NO_TAX });
    expect(totals.discountPesewas).toBe(4150);
    expect(totals.totalPesewas).toBe(41500 - 4150 + 3500);
  });

  it("waives delivery when the discounted subtotal meets the threshold", () => {
    const totals = computeTotals({ lines, discount: null, deliveryFeePesewas: 6000, freeDeliveryThresholdPesewas: 40000, tax: NO_TAX });
    expect(totals.freeDeliveryApplied).toBe(true);
    expect(totals.deliveryFeePesewas).toBe(0);
    expect(totals.totalPesewas).toBe(41500);
  });

  it("charges delivery when a discount takes the subtotal below the threshold", () => {
    const totals = computeTotals({ lines, discount: tenPercent, deliveryFeePesewas: 6000, freeDeliveryThresholdPesewas: 40000, tax: NO_TAX });
    expect(totals.freeDeliveryApplied).toBe(false);
    expect(totals.deliveryFeePesewas).toBe(6000);
  });

  it("does not add inclusive tax to the total but reports it", () => {
    const totals = computeTotals({
      lines: [{ unitPricePesewas: 11500, quantity: 1 }],
      discount: null,
      deliveryFeePesewas: 0,
      freeDeliveryThresholdPesewas: null,
      tax: { enabled: true, ratePercent: 15, inclusive: true },
    });
    expect(totals.taxPesewas).toBe(1500);
    expect(totals.totalPesewas).toBe(11500);
  });

  it("adds exclusive tax to the total", () => {
    const totals = computeTotals({
      lines: [{ unitPricePesewas: 10000, quantity: 1 }],
      discount: null,
      deliveryFeePesewas: 0,
      freeDeliveryThresholdPesewas: null,
      tax: { enabled: true, ratePercent: 15, inclusive: false },
    });
    expect(totals.taxPesewas).toBe(1500);
    expect(totals.totalPesewas).toBe(11500);
  });

  it("rejects fractional or negative quantities and prices", () => {
    expect(() =>
      computeTotals({ lines: [{ unitPricePesewas: 100, quantity: 1.5 }], discount: null, deliveryFeePesewas: 0, freeDeliveryThresholdPesewas: null, tax: NO_TAX }),
    ).toThrow();
    expect(() =>
      computeTotals({ lines: [{ unitPricePesewas: -1, quantity: 1 }], discount: null, deliveryFeePesewas: 0, freeDeliveryThresholdPesewas: null, tax: NO_TAX }),
    ).toThrow();
  });
});

describe("calculateDiscount", () => {
  it("never discounts more than the subtotal", () => {
    expect(calculateDiscount({ code: "BIG", type: "FIXED", value: 99999, minSubtotalPesewas: null }, 5000)).toBe(5000);
  });

  it("returns zero below the minimum subtotal", () => {
    expect(calculateDiscount({ ...tenPercent, minSubtotalPesewas: 20000 }, 19999)).toBe(0);
    expect(calculateDiscount({ ...tenPercent, minSubtotalPesewas: 20000 }, 20000)).toBe(2000);
  });

  it("clamps percentages to 0–100", () => {
    expect(calculateDiscount({ ...tenPercent, value: 150 }, 1000)).toBe(1000);
  });
});

describe("checkDiscountEligibility", () => {
  const base: DiscountState = {
    isActive: true,
    startsAt: null,
    expiresAt: null,
    maxUses: null,
    usedCount: 0,
    maxUsesPerCustomer: null,
    minSubtotalPesewas: null,
  };
  const now = new Date("2026-12-03T10:00:00Z");

  it("accepts an active code", () => {
    expect(checkDiscountEligibility(base, { subtotalPesewas: 1000, now })).toEqual({ ok: true });
  });

  it("rejects inactive, expired, future and exhausted codes", () => {
    expect(checkDiscountEligibility({ ...base, isActive: false }, { subtotalPesewas: 1000, now }).ok).toBe(false);
    expect(checkDiscountEligibility({ ...base, expiresAt: new Date("2026-12-01") }, { subtotalPesewas: 1000, now }).ok).toBe(false);
    expect(checkDiscountEligibility({ ...base, startsAt: new Date("2026-12-10") }, { subtotalPesewas: 1000, now }).ok).toBe(false);
    expect(checkDiscountEligibility({ ...base, maxUses: 5, usedCount: 5 }, { subtotalPesewas: 1000, now }).ok).toBe(false);
  });

  it("enforces per-customer limits when usage is known", () => {
    const rule = { ...base, maxUsesPerCustomer: 1 };
    expect(checkDiscountEligibility(rule, { subtotalPesewas: 1000, now }).ok).toBe(true);
    expect(checkDiscountEligibility(rule, { subtotalPesewas: 1000, now, customerUses: 1 }).ok).toBe(false);
  });

  it("explains a minimum spend", () => {
    const result = checkDiscountEligibility({ ...base, minSubtotalPesewas: 20000 }, { subtotalPesewas: 100, now });
    expect(result).toEqual({ ok: false, reason: "Spend 200.00 or more to use this code." });
  });
});
