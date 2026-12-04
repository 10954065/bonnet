import { z } from "zod";

import type { Construction } from "./construction";
import type { StudioOption } from "./options";

/**
 * Per-product viewer settings: material zones of an uploaded model, optional
 * fabric texture maps and the default camera. Client-safe; stored as JSON on
 * ProductCustomization and always read through these parsers.
 */

const keywordList = z.array(z.string().trim().min(1).max(60)).max(12);

/** Which mesh or material names of an uploaded GLB belong to each zone (matched case-insensitively, by "contains"). */
export const zonesSchema = z.object({
  outer: keywordList.default(["outer", "crown", "shell", "body"]),
  lining: keywordList.default(["lining", "inner", "inside"]),
  band: keywordList.default(["band", "trim"]),
  ruffle: keywordList.default(["ruffle", "frill"]),
  elastic: keywordList.default(["elastic", "casing"]),
  stitching: keywordList.default(["stitch", "thread", "seam"]),
  /** Height of the embroidery on an uploaded model, as a fraction of its height from the bottom. */
  embroideryHeight: z.number().min(0).max(1).default(0.45),
});
export type ZoneSettings = z.infer<typeof zonesSchema>;

export const ZONE_IDS = ["outer", "lining", "band", "ruffle", "elastic", "stitching"] as const;
export type MaterialZone = (typeof ZONE_IDS)[number];
/** More specific zones are tried first so "Outer_Band" counts as band, not outer. */
const MATCH_ORDER: MaterialZone[] = ["lining", "band", "ruffle", "elastic", "stitching", "outer"];

/** The zone a mesh/material name belongs to, or null (it then keeps its own material). */
export function zoneForName(name: string, zones: ZoneSettings): MaterialZone | null {
  const lower = name.toLowerCase();
  return MATCH_ORDER.find((zone) => zones[zone].some((keyword) => lower.includes(keyword.toLowerCase()))) ?? null;
}

const assetUrl = z.string().trim().max(1000).nullable().default(null);

export const texturesSchema = z.object({
  normalUrl: assetUrl,
  roughnessUrl: assetUrl,
  aoUrl: assetUrl,
  /** One repeat of the fabric maps, cm. */
  tileCm: z.number().min(1).max(60).default(6),
  /** Centimetres of fabric covered by one UV unit in an uploaded model (the reference model uses 100). */
  uvUnitCm: z.number().min(1).max(1000).default(100),
});
export type TextureSettings = z.infer<typeof texturesSchema>;

export const cameraSchema = z.object({
  azimuthDeg: z.number().min(-180).max(180).default(24),
  elevationDeg: z.number().min(-10).max(80).default(14),
  /** Distance from the bonnet, in multiples of its size. */
  distance: z.number().min(1.2).max(5).default(2.5),
});
export type CameraSettings = z.infer<typeof cameraSchema>;

function parseWith<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(typeof value === "object" && value !== null ? value : {});
  return parsed.success ? parsed.data : schema.parse({});
}

export const parseZones = (value: unknown): ZoneSettings => parseWith(zonesSchema, value);
export const parseTextures = (value: unknown): TextureSettings => parseWith(texturesSchema, value);
export const parseCamera = (value: unknown): CameraSettings => parseWith(cameraSchema, value);

/** Everything the studio needs to show one product in 3D. */
export interface StudioCustomization {
  construction: Construction;
  modelUrl: string | null;
  /** Head circumference the uploaded model was made at, cm. */
  modelBaseCircumferenceCm: number | null;
  /** False until the admin has checked the model against the real bonnet. */
  modelVerified: boolean;
  zones: ZoneSettings;
  textures: TextureSettings;
  camera: CameraSettings;
  options: StudioOption[];
}
