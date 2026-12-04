import { z } from "zod";

/**
 * How a bonnet is put together — the parameters of its reference 3D model.
 *
 * Each product stores its own construction, so every bonnet's reference model
 * follows its own pattern (banded or ruffle-edged, crown volume, number of
 * gathers…) rather than one generic shape. Measurements are in centimetres.
 * Client-safe: the studio builds the geometry in the browser from these values.
 */

export const CONSTRUCTION_STYLES = [
  { id: "BANDED", label: "Banded", description: "A gathered crown sewn into a wide, elasticated satin band." },
  { id: "RUFFLE_EDGE", label: "Ruffle edge", description: "A gathered crown finished with an elastic casing and a ruffled frill." },
] as const;

export const FABRICS = [
  { id: "satin", label: "Satin", description: "Smooth, glossy weave with a bright directional sheen." },
  { id: "silk", label: "Silk", description: "Softer, more diffuse lustre." },
] as const;

export type ConstructionStyle = (typeof CONSTRUCTION_STYLES)[number]["id"];
export type FabricId = (typeof FABRICS)[number]["id"];

/** Head circumference (cm) used when a size has no measurements of its own. */
export const DEFAULT_HEAD_CIRCUMFERENCE_CM = 56;

export const constructionSchema = z.object({
  style: z.enum(["BANDED", "RUFFLE_EDGE"]),
  fabric: z.enum(["satin", "silk"]),
  /** Widest point of the crown ÷ width of the opening. */
  crownVolume: z.number().min(1.1).max(1.9),
  /** Height of the crown above the opening ÷ radius of the opening. */
  crownHeight: z.number().min(0.8).max(1.8),
  /** Number of gathers the elastic pulls into the crown. */
  gatherCount: z.number().int().min(24).max(96),
  /** Deepest a gather fold can be (cm). */
  gatherDepthCm: z.number().min(0.2).max(2.5),
  /** How far the back hangs below the front, as a fraction of the opening radius. */
  backDrop: z.number().min(0).max(0.45),
  /** Height of the band (banded style), cm. */
  bandHeightCm: z.number().min(2).max(10),
  /** Width of the frill (ruffle style), cm. */
  ruffleWidthCm: z.number().min(2).max(10),
  /** Fabric length at the frill's outer edge ÷ its circumference — more is fuller. */
  ruffleFullness: z.number().min(1.1).max(3),
  /** Varies the natural creasing so two bonnets never crease identically. */
  seed: z.number().int().min(1).max(9999),
});

export type Construction = z.infer<typeof constructionSchema>;

export const DEFAULT_CONSTRUCTION: Construction = {
  style: "BANDED",
  fabric: "satin",
  crownVolume: 1.42,
  crownHeight: 1.0,
  gatherCount: 56,
  gatherDepthCm: 1.1,
  backDrop: 0.22,
  bandHeightCm: 5,
  ruffleWidthCm: 5,
  ruffleFullness: 1.8,
  seed: 7,
};

/** Reads stored construction JSON, filling gaps with defaults. Never throws. */
export function parseConstruction(value: unknown): Construction {
  const merged = typeof value === "object" && value !== null ? { ...DEFAULT_CONSTRUCTION, ...value } : DEFAULT_CONSTRUCTION;
  const parsed = constructionSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_CONSTRUCTION;
}
