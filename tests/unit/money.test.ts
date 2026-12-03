import { describe, expect, it } from "vitest";

import { formatMoney, percentOf, toDecimalString, toPesewas } from "@/lib/money";

describe("toPesewas", () => {
  it("converts numbers, numeric strings and Decimal-like values", () => {
    expect(toPesewas(180)).toBe(18000);
    expect(toPesewas("12.5")).toBe(1250);
    expect(toPesewas({ toString: () => "0.10" })).toBe(10);
  });

  it("avoids floating point drift", () => {
    expect(toPesewas(0.1 + 0.2)).toBe(30);
    expect(toPesewas("19.99")).toBe(1999);
  });

  it("treats null and undefined as zero", () => {
    expect(toPesewas(null)).toBe(0);
    expect(toPesewas(undefined)).toBe(0);
  });

  it("rejects non-numeric input", () => {
    expect(() => toPesewas("abc")).toThrow();
  });
});

describe("toDecimalString", () => {
  it("formats pesewas as fixed two-decimal strings", () => {
    expect(toDecimalString(18000)).toBe("180.00");
    expect(toDecimalString(5)).toBe("0.05");
    expect(toDecimalString(-250)).toBe("-2.50");
  });

  it("rejects fractional pesewas", () => {
    expect(() => toDecimalString(1.5)).toThrow();
  });
});

describe("formatMoney", () => {
  it("formats cedis with the GH₵ symbol", () => {
    expect(formatMoney(18000)).toMatch(/180\.00/);
    expect(formatMoney(18000)).toMatch(/GH₵|GHS/);
  });

  it("drops trailing zeros in compact mode for whole amounts only", () => {
    expect(formatMoney(18000, { compact: true })).not.toMatch(/\.00/);
    expect(formatMoney(18050, { compact: true })).toMatch(/180\.50/);
  });
});

describe("percentOf", () => {
  it("rounds to the nearest pesewa", () => {
    expect(percentOf(18000, 10)).toBe(1800);
    expect(percentOf(999, 15)).toBe(150);
  });
});
