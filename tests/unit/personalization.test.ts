import { describe, expect, it } from "vitest";

import {
  describePersonalization,
  nameSchema,
  parseStoredPersonalization,
  personalizationKey,
  personalizationSchema,
  storedSatinHex,
} from "@/lib/personalization/options";
import { linePricing, personalizationFeePesewas } from "@/lib/personalization/pricing";

const base = { name: "Ama", font: "signature", thread: "gold", band: "noir", motif: "butterfly" } as const;

describe("personalisation name rules", () => {
  it("accepts names, accents, initials and gentle punctuation", () => {
    for (const name of ["Ama", "Nana Yaa", "Adwoa-Kesewa", "D'Andre", "Zoë", "A.K.", "Esi 2"]) {
      expect(nameSchema.safeParse(name).success, name).toBe(true);
    }
  });

  it("collapses whitespace before validating", () => {
    expect(nameSchema.parse("  Ama    Serwaa ")).toBe("Ama Serwaa");
  });

  it("rejects empty, too-long and markup-like names", () => {
    for (const name of ["", "   ", "Abcdefghijklm", "<script>", "Ama!", "-Ama", "a\u0000b"]) {
      expect(nameSchema.safeParse(name).success, JSON.stringify(name)).toBe(false);
    }
  });
});

describe("personalisation choices", () => {
  it("only accepts options from the configured lists", () => {
    expect(personalizationSchema.safeParse(base).success).toBe(true);
    expect(personalizationSchema.safeParse({ ...base, thread: "neon" }).success).toBe(false);
    expect(personalizationSchema.safeParse({ ...base, motif: "skull" }).success).toBe(false);
  });

  it("gives identical designs the same key and different names different keys", () => {
    const a = personalizationSchema.parse(base);
    const b = personalizationSchema.parse({ ...base, name: "  Ama " });
    const c = personalizationSchema.parse({ ...base, name: "Esi" });
    expect(personalizationKey(a)).toBe(personalizationKey(b));
    expect(personalizationKey(a)).not.toBe(personalizationKey(c));
  });

  it("describes a design for the bag, emails and packing", () => {
    const rows = describePersonalization(personalizationSchema.parse(base));
    expect(rows).toContainEqual({ label: "Name", value: "Ama" });
    expect(rows).toContainEqual({ label: "Lettering colour", value: "Gold" });
    expect(rows).toContainEqual({ label: "Motif", value: "Butterfly" });
    expect(describePersonalization(personalizationSchema.parse({ ...base, motif: "none" })).some((row) => row.label === "Motif")).toBe(false);
  });

  it("reads stored snapshots defensively", () => {
    expect(parseStoredPersonalization(null)).toBeNull();
    expect(parseStoredPersonalization({ name: "<b>" })).toBeNull();
    expect(parseStoredPersonalization({ ...base, satinHex: "#2B3F9E" })?.name).toBe("Ama");
    expect(storedSatinHex({ ...base, satinHex: "#2B3F9E" })).toBe("#2B3F9E");
    expect(storedSatinHex({ satinHex: "red;background:url(x)" })).toBeNull();
  });
});

describe("personalisation pricing", () => {
  it("uses the product fee, or the studio default when none is set", () => {
    expect(personalizationFeePesewas({ personalizationFee: "35.00" })).toBe(3500);
    expect(personalizationFeePesewas({ personalizationFee: null })).toBe(3000);
  });

  it("adds the fee only to personalised lines", () => {
    const product = { price: "190.00", personalizationFee: "35.00" };
    expect(linePricing(product, { price: null }, true)).toEqual({ basePesewas: 19000, feePesewas: 3500, unitPesewas: 22500 });
    expect(linePricing(product, { price: "200.00" }, false)).toEqual({ basePesewas: 20000, feePesewas: 0, unitPesewas: 20000 });
  });
});
