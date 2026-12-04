"use client";

import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";

import type { Construction } from "@/lib/customization/construction";
import { buildBonnet, UV_UNIT_CM, type BonnetGeometry, type GeometryQuality, type MeshData, type ZoneId } from "@/lib/customization/geometry";

import { EmbroideryDecal } from "./EmbroideryDecal";
import type { EmbroiderySpec } from "./embroidery";
import { applyZoneAppearance, createZoneMaterials, disposeFabricMaterial, resolvePrint, type CustomMaps, type FabricAppearance } from "./materials";

function toBufferGeometry(mesh: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(mesh.positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(mesh.normals, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(mesh.uvs, 2));
  // Measured fold occlusion, multiplied into the fabric colour.
  const colours = new Float32Array(mesh.occlusion.length * 3);
  mesh.occlusion.forEach((value, index) => colours.set([value, value, value], index * 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  geometry.setIndex(new THREE.BufferAttribute(mesh.indices, 1));
  geometry.computeBoundingSphere();
  return geometry;
}

const ZONE_ORDER: ZoneId[] = ["outer", "lining", "band", "ruffle", "elastic", "stitching"];

/**
 * The reference bonnet, built in the browser from the product's construction
 * and the chosen size. Rebuilt only when the construction or size changes;
 * colours and patterns update the materials in place.
 */
export function ParametricBonnet({
  construction,
  headCircumferenceCm,
  quality,
  appearance,
  maps,
  tileCm,
  embroidery,
  onBuilt,
  onEmbroidery,
}: {
  construction: Construction;
  headCircumferenceCm: number;
  quality: GeometryQuality;
  appearance: Omit<FabricAppearance, "uvUnitCm" | "tileCm">;
  maps: CustomMaps;
  tileCm: number;
  embroidery: Omit<EmbroiderySpec, "aspect"> | null;
  onBuilt: (geometry: BonnetGeometry, appliedColour: string) => void;
  onEmbroidery: (shown: boolean) => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const built = useMemo(() => buildBonnet(construction, headCircumferenceCm, quality), [construction, headCircumferenceCm, quality]);
  const geometries = useMemo(() => {
    const entries = ZONE_ORDER.filter((zone) => built.zones[zone]).map((zone) => [zone, toBufferGeometry(built.zones[zone]!)] as const);
    return Object.fromEntries(entries) as Partial<Record<ZoneId, THREE.BufferGeometry>>;
  }, [built]);
  useEffect(() => () => Object.values(geometries).forEach((geometry) => geometry?.dispose()), [geometries]);

  const materials = useMemo(() => createZoneMaterials(), []);
  useEffect(() => () => Object.values(materials).forEach(disposeFabricMaterial), [materials]);

  const full: FabricAppearance = useMemo(() => ({ ...appearance, uvUnitCm: UV_UNIT_CM, tileCm }), [appearance, tileCm]);
  useLayoutEffect(() => {
    const print = resolvePrint(full, maps.print);
    for (const zone of ZONE_ORDER) applyZoneAppearance(materials[zone], zone, full, print, maps, true);
    onBuilt(built, String(materials.outer.userData.appliedColour));
    invalidate();
  }, [full, maps, materials, built, onBuilt, invalidate]);

  // The name sits on the band of a banded bonnet, and on the crown of a ruffled one.
  const decalZone: ZoneId = built.zones.band ? "band" : "outer";
  const decalTarget = useRef<THREE.Mesh>(null);
  const showEmbroidery = embroidery !== null && embroidery.name.length > 0;
  useEffect(() => {
    if (!showEmbroidery) onEmbroidery(false);
  }, [showEmbroidery, onEmbroidery]);

  return (
    <group>
      {ZONE_ORDER.map((zone) => {
        const geometry = geometries[zone];
        if (!geometry) return null;
        return (
          <mesh
            key={`${zone}-${geometry.uuid}`}
            ref={zone === decalZone ? decalTarget : undefined}
            name={zone}
            geometry={geometry}
            material={materials[zone]}
            castShadow={zone !== "stitching"}
            receiveShadow
          />
        );
      })}
      {showEmbroidery ? (
        <EmbroideryDecal
          target={decalTarget}
          targetKey={geometries[decalZone]?.uuid ?? "none"}
          anchor={built.embroidery}
          spec={embroidery}
          onReady={onEmbroidery}
        />
      ) : null}
    </group>
  );
}
