import { z } from "zod";

import { DEFAULT_HEAD_CIRCUMFERENCE_CM } from "./construction";

/**
 * Customisation options configured per product in the admin: sizes, linings,
 * patterns and extras. Client-safe — the studio uses it to show live prices —
 * and server-authoritative: carts and orders re-resolve every choice against
 * the database with `resolveSelection`, so a browser can't invent an option
 * or a price.
 */

export const OPTION_KINDS = ["SIZE", "LINING", "PATTERN", "EXTRA"] as const;
export type OptionKind = (typeof OPTION_KINDS)[number];

export const OPTION_KIND_LABELS: Record<OptionKind, string> = {
  SIZE: "Size",
  LINING: "Lining",
  PATTERN: "Pattern",
  EXTRA: "Extra",
};

/** Codes are stored on carts and orders, so they are short, lowercase and stable. */
export const optionCodeSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9][a-z0-9-]{0,39}$/, "Codes use lowercase letters, numbers and dashes (max 40).");

export const PATTERN_STYLES = [
  { id: "dots", label: "Polka dots" },
  { id: "leopard", label: "Leopard" },
  { id: "floral", label: "Floral" },
  { id: "abstract", label: "Abstract waves" },
  { id: "image", label: "Uploaded print" },
] as const;
export type PatternStyle = (typeof PATTERN_STYLES)[number]["id"];

const measurement = z.number().min(30).max(80).nullable();

export const sizeDataSchema = z.object({
  /** Head circumference range this size fits, in cm — measured by the maker, never guessed. */
  headMinCm: measurement.default(null),
  headMaxCm: measurement.default(null),
  /** Crown depth from opening to top, cm. */
  depthCm: z.number().min(5).max(60).nullable().default(null),
  fit: z.string().trim().max(160).nullable().default(null),
  /** Optional GLB modelled at exactly this size. */
  modelUrl: z.string().trim().max(1000).nullable().default(null),
});
export type SizeData = z.infer<typeof sizeDataSchema>;

export const patternDataSchema = z.object({
  style: z.enum(["dots", "leopard", "floral", "abstract", "image"]).default("dots"),
  /** Size of one repeat of the print on the fabric, cm. */
  scaleCm: z.number().min(1).max(40).default(8),
  /** Tileable print for the "image" style. */
  imageUrl: z.string().trim().max(1000).nullable().default(null),
});
export type PatternData = z.infer<typeof patternDataSchema>;

export function parseSizeData(value: unknown): SizeData {
  const parsed = sizeDataSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : sizeDataSchema.parse({});
}

export function parsePatternData(value: unknown): PatternData {
  const parsed = patternDataSchema.safeParse(value ?? {});
  return parsed.success ? parsed.data : patternDataSchema.parse({});
}

/** An option as the studio, cart and order code see it. Money in pesewas. */
export interface StudioOption {
  kind: OptionKind;
  code: string;
  label: string;
  description: string | null;
  pricePesewas: number;
  hex: string | null;
  available: boolean;
  size: SizeData | null;
  pattern: PatternData | null;
}

/** What the customer picked. Satin colour is the product variant and isn't repeated here. */
export const selectionSchema = z
  .object({
    size: optionCodeSchema.optional(),
    lining: optionCodeSchema.optional(),
    pattern: optionCodeSchema.optional(),
    extras: z.array(optionCodeSchema).max(8).optional(),
  })
  .strict();
export type Selection = z.infer<typeof selectionSchema>;

export interface ResolvedChoice {
  kind: OptionKind;
  code: string;
  label: string;
  pricePesewas: number;
}

export type ResolveResult =
  | { ok: true; choices: ResolvedChoice[]; optionsPesewas: number }
  | { ok: false; error: string };

/** True when the customer chose anything beyond the satin colour and embroidery. */
export function hasSelection(selection: Selection | undefined | null): selection is Selection {
  return Boolean(selection && (selection.size || selection.lining || selection.pattern || (selection.extras?.length ?? 0) > 0));
}

/**
 * Checks a selection against the product's options and prices it.
 * `published` is false when the product's studio isn't live: then only an
 * empty selection is accepted.
 */
export function resolveSelection(options: readonly StudioOption[], selection: Selection | undefined | null, published: boolean): ResolveResult {
  if (!published) {
    return hasSelection(selection) ? { ok: false, error: "These options aren't available for this bonnet any more." } : { ok: true, choices: [], optionsPesewas: 0 };
  }

  const choices: ResolvedChoice[] = [];
  const pick = (kind: OptionKind, code: string | undefined, required: boolean): string | null => {
    const ofKind = options.filter((option) => option.kind === kind);
    if (!code) return required && ofKind.length > 0 ? `Please choose a ${OPTION_KIND_LABELS[kind].toLowerCase()}.` : null;
    const option = ofKind.find((entry) => entry.code === code);
    if (!option) return `That ${OPTION_KIND_LABELS[kind].toLowerCase()} isn't offered any more. Please choose another.`;
    if (!option.available) return `${option.label} is sold out right now. Please choose another.`;
    choices.push({ kind, code: option.code, label: option.label, pricePesewas: option.pricePesewas });
    return null;
  };

  const errors = [
    pick("SIZE", selection?.size, true),
    pick("LINING", selection?.lining, false),
    pick("PATTERN", selection?.pattern, false),
  ];
  const extras = selection?.extras ?? [];
  if (new Set(extras).size !== extras.length) errors.push("Each extra can only be added once.");
  for (const code of extras) errors.push(pick("EXTRA", code, false));

  const error = errors.find((entry): entry is string => entry !== null);
  if (error) return { ok: false, error };
  return { ok: true, choices, optionsPesewas: choices.reduce((sum, choice) => sum + choice.pricePesewas, 0) };
}

/** Canonical, order-independent text form of a selection (part of the cart line identity). */
export function selectionKey(selection: Selection | undefined | null): string {
  if (!hasSelection(selection)) return "";
  const extras = [...(selection.extras ?? [])].sort().join(",");
  return [`s:${selection.size ?? ""}`, `l:${selection.lining ?? ""}`, `p:${selection.pattern ?? ""}`, `x:${extras}`].join("|");
}

/** Head circumference (cm) to model a size at: the middle of its measured range. */
export function headCircumferenceOf(size: SizeData | null | undefined): number {
  if (!size) return DEFAULT_HEAD_CIRCUMFERENCE_CM;
  if (size.headMinCm !== null && size.headMaxCm !== null) return (size.headMinCm + size.headMaxCm) / 2;
  return size.headMinCm ?? size.headMaxCm ?? DEFAULT_HEAD_CIRCUMFERENCE_CM;
}

/** "54–58 cm head" style summary, or null when the maker hasn't measured the size yet. */
export function describeSizeFit(size: SizeData | null | undefined): string | null {
  if (!size) return null;
  if (size.headMinCm !== null && size.headMaxCm !== null) return `${size.headMinCm}–${size.headMaxCm} cm head`;
  if (size.headMinCm !== null) return `${size.headMinCm} cm head and up`;
  if (size.headMaxCm !== null) return `Up to ${size.headMaxCm} cm head`;
  return null;
}

/** Rows for the bag, emails and the packing view. */
export function describeChoices(choices: readonly ResolvedChoice[]): { label: string; value: string }[] {
  const order: OptionKind[] = ["SIZE", "PATTERN", "LINING", "EXTRA"];
  return [...choices]
    .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind))
    .map((choice) => ({ label: OPTION_KIND_LABELS[choice.kind], value: choice.label }));
}
