import * as THREE from "three";

import type { FabricId } from "@/lib/customization/construction";
import type { ZoneId } from "@/lib/customization/geometry";
import type { PatternData } from "@/lib/customization/options";

import { getFabricMaps, getPatternTexture } from "./fabric-textures";

/**
 * Physically based fabric materials, one per material zone. Colour and
 * pattern changes update these materials in place, so the geometry — and
 * every gather, wrinkle and seam in it — never changes when a colour does.
 */

export interface FabricAppearance {
  fabric: FabricId;
  satinHex: string;
  /** Lining colour; null keeps the satin colour. */
  liningHex: string | null;
  /** Band colour; null matches the satin (and its pattern). */
  bandHex: string | null;
  pattern: (PatternData & { inkHex: string | null }) | null;
  /** Centimetres of fabric per UV unit for the model being shown. */
  uvUnitCm: number;
  /** One repeat of the fabric's micro-crease maps, cm. */
  tileCm: number;
}

/** Maps that replace the generated ones: uploaded by the admin, or baked into an uploaded model. */
export interface CustomMaps {
  normal?: THREE.Texture | null;
  roughness?: THREE.Texture | null;
  ao?: THREE.Texture | null;
  /** Uploaded print for the "image" pattern style. */
  print?: THREE.Texture | null;
}

const FABRIC_FINISH: Record<FabricId, Partial<THREE.MeshPhysicalMaterialParameters>> = {
  // Satin: glossy face, bright highlight stretched along the weave.
  satin: { roughness: 0.3, sheen: 0.7, sheenRoughness: 0.32, anisotropy: 0.55, specularIntensity: 0.85, envMapIntensity: 1.1 },
  // Silk: softer, more diffuse lustre.
  silk: { roughness: 0.47, sheen: 1, sheenRoughness: 0.55, anisotropy: 0.25, specularIntensity: 0.6, envMapIntensity: 1 },
};

const WHITE = new THREE.Color("#ffffff");
const BLACK = new THREE.Color("#000000");

export type ZoneMaterials = Record<ZoneId, THREE.MeshPhysicalMaterial>;

export function createZoneMaterial(zone: ZoneId): THREE.MeshPhysicalMaterial {
  if (zone === "stitching") return new THREE.MeshPhysicalMaterial({ roughness: 0.62, metalness: 0 });
  // The frill is a single sheet of fabric seen from both sides.
  return new THREE.MeshPhysicalMaterial({ side: zone === "ruffle" ? THREE.DoubleSide : THREE.FrontSide, metalness: 0 });
}

export function createZoneMaterials(): ZoneMaterials {
  return {
    outer: createZoneMaterial("outer"),
    lining: createZoneMaterial("lining"),
    band: createZoneMaterial("band"),
    ruffle: createZoneMaterial("ruffle"),
    elastic: createZoneMaterial("elastic"),
    stitching: createZoneMaterial("stitching"),
  };
}

/** Disposes a material and the texture copies it owns (shared and supplied textures are left alone). */
export function disposeFabricMaterial(material: THREE.MeshPhysicalMaterial): void {
  for (const texture of [material.normalMap, material.roughnessMap]) {
    if (texture?.userData.studioClone) texture.dispose();
  }
  material.dispose();
}

function repeatClone(texture: THREE.Texture, repeat: number): THREE.Texture {
  const clone = texture.clone();
  clone.userData.studioClone = true;
  clone.wrapS = THREE.RepeatWrapping;
  clone.wrapT = THREE.RepeatWrapping;
  clone.repeat.set(repeat, repeat);
  clone.needsUpdate = true;
  return clone;
}

/** Uses the supplied map, or a per-material copy of the generated one tiled to `repeat`. */
function assignMap(material: THREE.MeshPhysicalMaterial, slot: "normalMap" | "roughnessMap", custom: THREE.Texture | null | undefined, generated: THREE.Texture, repeat: number) {
  const current = material[slot];
  if (custom) {
    if (current !== custom && current?.userData.studioClone) current.dispose();
    material[slot] = custom;
    return;
  }
  if (current?.userData.studioClone && current.source === generated.source && current.repeat.x === repeat) return;
  if (current?.userData.studioClone) current.dispose();
  material[slot] = repeatClone(generated, repeat);
}

function zoneColour(zone: Exclude<ZoneId, "stitching">, appearance: FabricAppearance): { hex: string; patterned: boolean } {
  switch (zone) {
    case "band":
      return { hex: appearance.bandHex ?? appearance.satinHex, patterned: appearance.bandHex === null };
    case "lining":
      return { hex: appearance.liningHex ?? appearance.satinHex, patterned: false };
    default:
      return { hex: appearance.satinHex, patterned: true };
  }
}

/** The print for the chosen pattern, tiled to its real size. Null for plain satin. */
export function resolvePrint(appearance: FabricAppearance, uploadedPrint: THREE.Texture | null | undefined): THREE.Texture | null {
  const { pattern } = appearance;
  if (!pattern) return null;
  const print = pattern.style === "image" ? (uploadedPrint ?? null) : getPatternTexture(pattern.style, appearance.satinHex, pattern.inkHex ?? "#1d1715");
  if (!print) return null;
  const repeat = appearance.uvUnitCm / pattern.scaleCm;
  if (print.repeat.x !== repeat || print.wrapS !== THREE.RepeatWrapping) {
    print.wrapS = THREE.RepeatWrapping;
    print.wrapT = THREE.RepeatWrapping;
    print.repeat.set(repeat, repeat);
    print.needsUpdate = true;
  }
  return print;
}

/** Applies colour, fabric finish, print and maps to one zone's material. */
export function applyZoneAppearance(
  material: THREE.MeshPhysicalMaterial,
  zone: ZoneId,
  appearance: FabricAppearance,
  print: THREE.Texture | null,
  maps: CustomMaps,
  vertexOcclusion: boolean,
): void {
  if (zone === "stitching") {
    // Stitches are sewn in a thread that matches the satin, a shade deeper.
    material.color.set(appearance.satinHex).lerp(BLACK, 0.28);
    material.sheen = 0.5;
    material.sheenColor.set(appearance.satinHex);
    material.vertexColors = false;
    material.needsUpdate = true;
    return;
  }
  const colour = zoneColour(zone, appearance);
  const printed = colour.patterned && print !== null;
  const fabricMaps = getFabricMaps();
  const microRepeat = appearance.uvUnitCm / appearance.tileCm;

  material.setValues(FABRIC_FINISH[appearance.fabric]);
  material.color.set(printed ? "#ffffff" : colour.hex);
  material.map = printed ? print : null;
  material.sheenColor.set(colour.hex).lerp(WHITE, 0.35);
  material.vertexColors = vertexOcclusion;
  material.aoMap = maps.ao ?? null;
  assignMap(material, "normalMap", maps.normal, fabricMaps.normal, microRepeat);
  assignMap(material, "roughnessMap", maps.roughness, fabricMaps.roughness, microRepeat);
  material.normalScale.set(0.35, 0.35);
  material.userData.appliedColour = printed ? `pattern:${appearance.pattern?.style}` : colour.hex.toLowerCase();
  material.needsUpdate = true;
}
