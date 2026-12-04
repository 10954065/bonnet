import { z } from "zod";

import { selectionKey, selectionSchema } from "@/lib/customization/options";

/**
 * Bonnet personalisation — the options customers can choose in the studio.
 *
 * Client-safe (used by the live preview) and server-authoritative: every
 * choice is re-validated against these lists before it reaches the cart, and
 * the fee is always taken from the product on the server.
 *
 * To add a colour or motif, add an entry here; ids are stored on orders, so
 * rename labels freely but never reuse an id for something different.
 */

export const NAME_MAX_LENGTH = 12;

/** Letters (any language), numbers, spaces and a few gentle punctuation marks. */
const NAME_PATTERN = /^[\p{L}\p{M}0-9][\p{L}\p{M}0-9 .'&-]*$/u;

export const LETTERING_FONTS = [
  { id: "signature", label: "Signature", description: "Flowing script" },
  { id: "brush", label: "Brush", description: "Bold hand-lettered script" },
  { id: "classic", label: "Classic", description: "Engraved serif capitals" },
  { id: "modern", label: "Modern", description: "Clean spaced capitals" },
] as const;

export const THREAD_COLOURS = [
  { id: "pearl", label: "Pearl white", hex: "#FBF8F2", metallic: false },
  { id: "gold", label: "Gold", hex: "#C9A35A", metallic: true },
  { id: "rose-gold", label: "Rose gold", hex: "#D4A08C", metallic: true },
  { id: "silver", label: "Silver", hex: "#C9CBCF", metallic: true },
  { id: "blush", label: "Blush", hex: "#EDB9BE", metallic: false },
  { id: "noir", label: "Noir", hex: "#1D1715", metallic: false },
] as const;

/** "match" follows the satin colour, slightly deepened. */
export const BAND_COLOURS = [
  { id: "match", label: "Match the satin", hex: null },
  { id: "noir", label: "Noir", hex: "#211C1A" },
  { id: "midnight", label: "Midnight navy", hex: "#1E2538" },
  { id: "chocolate", label: "Chocolate", hex: "#4A3329" },
  { id: "ivory", label: "Ivory", hex: "#EFE7DA" },
  { id: "blush", label: "Blush", hex: "#D8A9A6" },
] as const;

export const MOTIFS = [
  { id: "none", label: "No motif" },
  { id: "butterfly", label: "Butterfly" },
  { id: "heart", label: "Heart" },
  { id: "crown", label: "Crown" },
  { id: "star", label: "Star" },
  { id: "flower", label: "Flower" },
] as const;

export type LetteringFontId = (typeof LETTERING_FONTS)[number]["id"];
export type ThreadColourId = (typeof THREAD_COLOURS)[number]["id"];
export type BandColourId = (typeof BAND_COLOURS)[number]["id"];
export type MotifId = (typeof MOTIFS)[number]["id"];

const ids = <T extends readonly { id: string }[]>(list: T) => list.map((entry) => entry.id) as [T[number]["id"], ...T[number]["id"][]];

/** Collapses whitespace so "  Ama   Serwaa " and "Ama Serwaa" are the same name. */
export function normalizeName(value: string): string {
  return value.normalize("NFC").replace(/\s+/g, " ").trim();
}

export const nameSchema = z
  .string()
  .transform(normalizeName)
  .pipe(
    z
      .string()
      .min(1, "Enter the name you'd like on your bonnet.")
      .max(NAME_MAX_LENGTH, `Names can be up to ${NAME_MAX_LENGTH} characters.`)
      .regex(NAME_PATTERN, "Please use letters, numbers, spaces, hyphens or apostrophes."),
  );

export const personalizationSchema = z.object({
  name: nameSchema,
  font: z.enum(ids(LETTERING_FONTS)),
  thread: z.enum(ids(THREAD_COLOURS)),
  band: z.enum(ids(BAND_COLOURS)),
  motif: z.enum(ids(MOTIFS)),
  /** Size, lining, pattern and extras chosen in the 3D studio (products with a published studio only). */
  options: selectionSchema.optional(),
});

export type Personalization = z.infer<typeof personalizationSchema>;

export const DEFAULT_PERSONALIZATION: Omit<Personalization, "name"> = {
  font: "signature",
  thread: "pearl",
  band: "match",
  motif: "none",
};

/** Stable identity for a set of choices: identical bonnets share one cart line, different names get their own. */
export function personalizationKey(value: Personalization): string {
  const base = [value.name, value.font, value.thread, value.band, value.motif].join("|");
  const options = selectionKey(value.options);
  return options ? `${base}|${options}` : base;
}

function labelOf<T extends readonly { id: string; label: string }[]>(list: T, id: string): string {
  return list.find((entry) => entry.id === id)?.label ?? id;
}

/** Human-readable summary, e.g. for the bag, order emails and the admin packing view. */
export function describePersonalization(value: Personalization): { label: string; value: string }[] {
  const rows = [
    { label: "Name", value: value.name },
    { label: "Lettering", value: labelOf(LETTERING_FONTS, value.font) },
    { label: "Lettering colour", value: labelOf(THREAD_COLOURS, value.thread) },
    { label: "Band", value: labelOf(BAND_COLOURS, value.band) },
  ];
  if (value.motif !== "none") rows.push({ label: "Motif", value: labelOf(MOTIFS, value.motif) });
  return rows;
}

/** Reads a stored (JSON) personalisation defensively — returns null for anything malformed. */
export function parseStoredPersonalization(value: unknown): Personalization | null {
  if (value === null || value === undefined) return null;
  const parsed = personalizationSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** The satin colour recorded alongside an order's personalisation snapshot, if any. */
export function storedSatinHex(value: unknown): string | null {
  if (typeof value !== "object" || value === null || !("satinHex" in value)) return null;
  const hex = (value as { satinHex: unknown }).satinHex;
  return typeof hex === "string" && /^#[0-9a-f]{3,6}$/i.test(hex) ? hex : null;
}
