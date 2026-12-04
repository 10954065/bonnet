import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { toPesewas } from "@/lib/money";
import type { Personalization } from "@/lib/personalization/options";

import { configurationId } from "./config-id";
import { buildConfigurationSnapshot, type StoredConfiguration } from "./configuration";
import { parseConstruction } from "./construction";
import {
  hasSelection,
  headCircumferenceOf,
  parsePatternData,
  parseSizeData,
  resolveSelection,
  type OptionKind,
  type ResolveResult,
  type StudioOption,
} from "./options";
import { parseCamera, parseTextures, parseZones, type StudioCustomization } from "./settings";

/** Prisma select for everything the studio, cart and checkout need from a product's customisation. */
export const customizationSelect = {
  status: true,
  construction: true,
  modelUrl: true,
  modelBaseCircumferenceCm: true,
  modelVerified: true,
  materialZones: true,
  textures: true,
  camera: true,
  options: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }, { label: "asc" }] },
} satisfies Prisma.ProductCustomizationSelect;

export type CustomizationRow = Prisma.ProductCustomizationGetPayload<{ select: typeof customizationSelect }>;
type OptionRow = CustomizationRow["options"][number];

export function toStudioOption(row: OptionRow): StudioOption {
  return {
    kind: row.kind as OptionKind,
    code: row.code,
    label: row.label,
    description: row.description,
    pricePesewas: toPesewas(row.priceDelta),
    hex: row.hex,
    available: row.isAvailable,
    size: row.kind === "SIZE" ? parseSizeData(row.data) : null,
    pattern: row.kind === "PATTERN" ? parsePatternData(row.data) : null,
  };
}

export function toStudioCustomization(row: CustomizationRow): StudioCustomization {
  return {
    construction: parseConstruction(row.construction),
    modelUrl: row.modelUrl,
    modelBaseCircumferenceCm: row.modelBaseCircumferenceCm === null ? null : Number(row.modelBaseCircumferenceCm),
    modelVerified: row.modelVerified,
    zones: parseZones(row.materialZones),
    textures: parseTextures(row.textures),
    camera: parseCamera(row.camera),
    options: row.options.map(toStudioOption),
  };
}

/** The published studio for a product, or null when it isn't live. */
export function publishedCustomization(row: CustomizationRow | null | undefined): StudioCustomization | null {
  return row && row.status === "PUBLISHED" ? toStudioCustomization(row) : null;
}

/** Re-checks a cart line's studio choices against the product as it is now. */
export function resolveLineOptions(row: CustomizationRow | null | undefined, personalization: Personalization | null): ResolveResult {
  if (!personalization) return { ok: true, choices: [], optionsPesewas: 0 };
  const studio = publishedCustomization(row);
  if (!studio) {
    return hasSelection(personalization.options)
      ? { ok: false, error: "These options aren't available for this bonnet any more." }
      : { ok: true, choices: [], optionsPesewas: 0 };
  }
  return resolveSelection(studio.options, personalization.options, true);
}

/** The full design snapshot stored on the order line. Null when the line has no studio choices. */
export function orderConfiguration(input: {
  productId: string;
  variantId: string;
  personalizationKey: string;
  personalization: Personalization;
  customization: CustomizationRow | null | undefined;
  resolved: Extract<ResolveResult, { ok: true }>;
}): StoredConfiguration | null {
  const studio = publishedCustomization(input.customization);
  if (!studio || !hasSelection(input.personalization.options)) return null;
  const find = (kind: OptionKind, code: string | undefined) => studio.options.find((option) => option.kind === kind && option.code === code) ?? null;
  const size = find("SIZE", input.personalization.options.size);
  const lining = find("LINING", input.personalization.options.lining);
  const pattern = find("PATTERN", input.personalization.options.pattern);
  return buildConfigurationSnapshot({
    id: configurationId(input.productId, input.variantId, input.personalizationKey),
    choices: input.resolved.choices,
    headCircumferenceCm: headCircumferenceOf(size?.size),
    construction: studio.construction,
    modelUrl: size?.size?.modelUrl ?? studio.modelUrl,
    liningHex: lining?.hex && /^#[0-9a-fA-F]{6}$/.test(lining.hex) ? lining.hex : null,
    pattern: pattern?.pattern ? { ...pattern.pattern, inkHex: pattern.hex && /^#[0-9a-fA-F]{6}$/.test(pattern.hex) ? pattern.hex : null } : null,
  });
}
