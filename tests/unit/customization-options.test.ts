import { describe, expect, it } from "vitest";

import { configurationId } from "@/lib/customization/config-id";
import { buildConfigurationSnapshot, parseStoredConfiguration } from "@/lib/customization/configuration";
import { DEFAULT_CONSTRUCTION } from "@/lib/customization/construction";
import {
  describeChoices,
  describeSizeFit,
  headCircumferenceOf,
  parsePatternData,
  parseSizeData,
  resolveSelection,
  selectionKey,
  selectionSchema,
  type StudioOption,
} from "@/lib/customization/options";
import { parseCamera, parseZones } from "@/lib/customization/settings";
import { personalizationKey, personalizationSchema } from "@/lib/personalization/options";
import { linePricing } from "@/lib/personalization/pricing";

function option(partial: Partial<StudioOption> & Pick<StudioOption, "kind" | "code">): StudioOption {
  return { label: partial.code, description: null, pricePesewas: 0, hex: null, available: true, size: null, pattern: null, ...partial };
}

const OPTIONS: StudioOption[] = [
  option({ kind: "SIZE", code: "m", label: "Medium", size: parseSizeData({ headMinCm: 54, headMaxCm: 58 }) }),
  option({ kind: "SIZE", code: "xl", label: "Extra large", pricePesewas: 1500, size: parseSizeData({ headMinCm: 60, headMaxCm: 64 }) }),
  option({ kind: "SIZE", code: "l", label: "Large", available: false }),
  option({ kind: "LINING", code: "ivory", label: "Ivory lining", hex: "#EFE7DA" }),
  option({ kind: "PATTERN", code: "dots", label: "Polka dots", pricePesewas: 2000, pattern: parsePatternData({ style: "dots" }) }),
  option({ kind: "EXTRA", code: "gift-note", label: "Handwritten gift note", pricePesewas: 2500 }),
  option({ kind: "EXTRA", code: "gift-box", label: "Gift box", pricePesewas: 1000 }),
];

describe("studio option resolution", () => {
  it("prices a valid selection from the server-side option list", () => {
    const result = resolveSelection(OPTIONS, { size: "xl", pattern: "dots", extras: ["gift-note", "gift-box"] }, true);
    expect(result).toMatchObject({ ok: true, optionsPesewas: 1500 + 2000 + 2500 + 1000 });
  });

  it("requires a size when the product has sizes", () => {
    expect(resolveSelection(OPTIONS, { lining: "ivory" }, true)).toEqual({ ok: false, error: "Please choose a size." });
    expect(resolveSelection(OPTIONS.filter((o) => o.kind !== "SIZE"), {}, true)).toMatchObject({ ok: true, optionsPesewas: 0 });
  });

  it("refuses unknown, sold-out and duplicated choices", () => {
    expect(resolveSelection(OPTIONS, { size: "xxs" }, true).ok).toBe(false);
    expect(resolveSelection(OPTIONS, { size: "l" }, true)).toEqual({ ok: false, error: "Large is sold out right now. Please choose another." });
    expect(resolveSelection(OPTIONS, { size: "m", extras: ["gift-box", "gift-box"] }, true).ok).toBe(false);
    // A code that exists, but for a different kind, is not accepted.
    expect(resolveSelection(OPTIONS, { size: "m", pattern: "ivory" }, true).ok).toBe(false);
  });

  it("only accepts an empty selection when the studio isn't published", () => {
    expect(resolveSelection(OPTIONS, { size: "m" }, false).ok).toBe(false);
    expect(resolveSelection(OPTIONS, undefined, false)).toEqual({ ok: true, choices: [], optionsPesewas: 0 });
  });

  it("rejects unexpected keys and malformed codes in the selection", () => {
    expect(selectionSchema.safeParse({ size: "m", price: 0 }).success).toBe(false);
    expect(selectionSchema.safeParse({ size: "M<script>" }).success).toBe(false);
    expect(selectionSchema.safeParse({ extras: Array.from({ length: 9 }, (_, i) => `x${i}`) }).success).toBe(false);
  });

  it("describes choices in a stable order", () => {
    const result = resolveSelection(OPTIONS, { extras: ["gift-box"], pattern: "dots", size: "m" }, true);
    if (!result.ok) throw new Error(result.error);
    expect(describeChoices(result.choices).map((row) => row.label)).toEqual(["Size", "Pattern", "Extra"]);
  });
});

describe("cart line identity and pricing", () => {
  const base = { name: "Ama", font: "signature", thread: "gold", band: "noir", motif: "none" } as const;

  it("keeps the old key for designs without studio options", () => {
    expect(personalizationKey(personalizationSchema.parse(base))).toBe("Ama|signature|gold|noir|none");
  });

  it("gives different sizes different lines, but ignores extras order", () => {
    const a = personalizationSchema.parse({ ...base, options: { size: "m", extras: ["b", "a"] } });
    const b = personalizationSchema.parse({ ...base, options: { size: "m", extras: ["a", "b"] } });
    const c = personalizationSchema.parse({ ...base, options: { size: "xl", extras: ["a", "b"] } });
    expect(personalizationKey(a)).toBe(personalizationKey(b));
    expect(personalizationKey(a)).not.toBe(personalizationKey(c));
    expect(selectionKey({})).toBe("");
  });

  it("adds option prices on top of the personalisation fee", () => {
    const product = { price: "200.00", personalizationFee: "30.00" };
    expect(linePricing(product, { price: null }, true, 4500)).toEqual({ basePesewas: 20000, feePesewas: 7500, unitPesewas: 27500 });
    // Options never apply to a plain (unpersonalised) line.
    expect(linePricing(product, { price: null }, false, 4500).unitPesewas).toBe(20000);
    expect(() => linePricing(product, { price: null }, true, -1)).toThrow();
  });
});

describe("design identifiers and snapshots", () => {
  it("is stable for the same design and changes with any choice", () => {
    const id = configurationId("prod1", "var1", "Ama|signature|gold|noir|none|s:m|l:|p:|x:");
    expect(id).toMatch(/^CFG-[0-9A-Z]{5}-[0-9A-Z]{5}$/);
    expect(configurationId("prod1", "var1", "Ama|signature|gold|noir|none|s:m|l:|p:|x:")).toBe(id);
    expect(configurationId("prod1", "var1", "Ama|signature|gold|noir|none|s:xl|l:|p:|x:")).not.toBe(id);
    expect(configurationId("prod1", "var2", "Ama|signature|gold|noir|none|s:m|l:|p:|x:")).not.toBe(id);
  });

  it("round-trips a stored configuration and ignores tampered ones", () => {
    const snapshot = buildConfigurationSnapshot({
      id: "CFG-7K2M9-QXA4D",
      choices: [{ kind: "SIZE", code: "m", label: "Medium", pricePesewas: 0 }],
      headCircumferenceCm: 56,
      construction: DEFAULT_CONSTRUCTION,
      modelUrl: null,
      liningHex: "#EFE7DA",
      pattern: null,
    });
    expect(parseStoredConfiguration({ name: "Ama", configuration: snapshot })).toEqual(snapshot);
    expect(parseStoredConfiguration({ name: "Ama" })).toBeNull();
    expect(parseStoredConfiguration({ configuration: { ...snapshot, id: "nope" } })).toBeNull();
  });
});

describe("sizes and viewer settings", () => {
  it("models a size at the middle of its measured range, never inventing one", () => {
    expect(headCircumferenceOf(parseSizeData({ headMinCm: 54, headMaxCm: 58 }))).toBe(56);
    expect(headCircumferenceOf(parseSizeData({}))).toBe(56);
    expect(describeSizeFit(parseSizeData({}))).toBeNull();
    expect(describeSizeFit(parseSizeData({ headMinCm: 54, headMaxCm: 58 }))).toBe("54–58 cm head");
  });

  it("reads stored settings defensively", () => {
    expect(parseZones(null).outer).toContain("outer");
    expect(parseCamera({ azimuthDeg: 900 }).azimuthDeg).toBe(24);
    expect(parseSizeData({ headMinCm: "big" }).headMinCm).toBeNull();
  });
});

describe("material zones of uploaded models", () => {
  it("matches mesh names to zones, most specific first", async () => {
    const { zoneForName } = await import("@/lib/customization/settings");
    const zones = parseZones({});
    expect(zoneForName("Bonnet_Outer", zones)).toBe("outer");
    expect(zoneForName("Outer_Band", zones)).toBe("band");
    expect(zoneForName("satin lining.001", zones)).toBe("lining");
    expect(zoneForName("Tag_Label", zones)).toBeNull();
    expect(zoneForName("Mesh7", parseZones({ outer: ["mesh7"] }))).toBe("outer");
  });
});
