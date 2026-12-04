"use client";

import { useGLTF } from "@react-three/drei";
import { createPortal, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

import type { SurfaceAnchor, Vec3, ZoneId } from "@/lib/customization/geometry";
import { zoneForName, type ZoneSettings } from "@/lib/customization/settings";

import { EmbroideryDecal } from "./EmbroideryDecal";
import type { EmbroiderySpec } from "./embroidery";
import { applyZoneAppearance, createZoneMaterial, disposeFabricMaterial, resolvePrint, type CustomMaps, type FabricAppearance } from "./materials";

/** Models whose largest side is under this are assumed to be in metres (Blender's default). */
const METRES_THRESHOLD = 3;

/** Finds a mesh's zone from its own or its material's name. Unmatched meshes keep their original material. */
export function zoneOf(object: THREE.Mesh, zones: ZoneSettings): ZoneId | null {
  const material = Array.isArray(object.material) ? object.material[0] : object.material;
  return zoneForName(`${object.name} ${material?.name ?? ""}`, zones);
}

interface Part {
  mesh: THREE.Mesh;
  zone: ZoneId;
  material: THREE.MeshPhysicalMaterial;
  baked: CustomMaps;
  hasVertexColours: boolean;
}

/**
 * An uploaded GLB (made in Blender from the real bonnet). Each mesh is
 * matched to a material zone by name; baked normal / AO maps from the model
 * are kept, so its modelled folds stay intact when colours change.
 */
export function UploadedBonnet({
  url,
  zones,
  scale,
  appearance,
  maps,
  uvUnitCm,
  tileCm,
  embroidery,
  onBuilt,
  onEmbroidery,
}: {
  url: string;
  zones: ZoneSettings;
  /** Horizontal and vertical fit for sizes without their own model. */
  scale: { horizontal: number; vertical: number };
  appearance: Omit<FabricAppearance, "uvUnitCm" | "tileCm">;
  maps: CustomMaps;
  uvUnitCm: number;
  tileCm: number;
  embroidery: Omit<EmbroiderySpec, "aspect"> | null;
  onBuilt: (info: { bounds: { min: Vec3; max: Vec3 }; zones: string[]; openingCm: number | null }, appliedColour: string) => void;
  onEmbroidery: (shown: boolean) => void;
}) {
  // Meshopt-compressed models are supported; Draco is off (its decoder would load from a third-party CDN).
  const gltf = useGLTF(url, false, true);
  const invalidate = useThree((state) => state.invalidate);

  const { root, parts, unitScale } = useMemo(() => {
    const clone = gltf.scene.clone(true);
    const found: Part[] = [];
    clone.traverse((object) => {
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
      const zone = zoneOf(object, zones);
      if (!zone) return;
      const original = (Array.isArray(object.material) ? object.material[0] : object.material) as THREE.MeshStandardMaterial;
      const material = createZoneMaterial(zone);
      if (zone !== "ruffle" && original?.side === THREE.DoubleSide) material.side = THREE.DoubleSide;
      object.material = material;
      found.push({
        mesh: object,
        zone,
        material,
        baked: { normal: original?.normalMap ?? null, roughness: original?.roughnessMap ?? null, ao: original?.aoMap ?? null },
        hasVertexColours: Boolean(object.geometry.getAttribute("color")),
      });
    });
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    const largest = Math.max(size.x, size.y, size.z);
    return { root: clone, parts: found, unitScale: largest > 0 && largest < METRES_THRESHOLD ? 100 : 1 };
  }, [gltf.scene, zones]);
  useEffect(() => () => parts.forEach((part) => disposeFabricMaterial(part.material)), [parts]);

  const group = useRef<THREE.Group>(null);
  const [anchor, setAnchor] = useState<{ anchor: SurfaceAnchor; mesh: THREE.Mesh } | null>(null);
  const decalTarget = useRef<THREE.Mesh | null>(null);

  const full: FabricAppearance = useMemo(() => ({ ...appearance, uvUnitCm, tileCm }), [appearance, uvUnitCm, tileCm]);
  useLayoutEffect(() => {
    const print = resolvePrint(full, maps.print);
    for (const part of parts) {
      // Admin-uploaded maps win over maps baked into the model.
      const partMaps: CustomMaps = {
        normal: maps.normal ?? part.baked.normal,
        roughness: maps.roughness ?? part.baked.roughness,
        ao: maps.ao ?? part.baked.ao,
      };
      applyZoneAppearance(part.material, part.zone, full, print, partMaps, part.hasVertexColours);
    }
    invalidate();
  }, [full, maps, parts, invalidate]);

  // Centre the model, convert to cm, fit the size, then find where the name goes.
  useLayoutEffect(() => {
    const node = group.current;
    if (!node) return;
    node.scale.set(unitScale * scale.horizontal, unitScale * scale.vertical, unitScale * scale.horizontal);
    node.position.set(0, 0, 0);
    node.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(node);
    const centre = box.getCenter(new THREE.Vector3());
    node.position.set(-centre.x, 0, -centre.z);
    node.updateMatrixWorld(true);
    box.setFromObject(node);

    const outerParts = parts.filter((part) => part.zone === "outer" || part.zone === "band").map((part) => part.mesh);
    const targets = outerParts.length > 0 ? outerParts : parts.map((part) => part.mesh);
    // Try the configured height first, then nearby heights, until the ray meets the fabric.
    const fractions = [0, 0.1, -0.1, 0.2, -0.2, 0.3].map((offset) => Math.min(0.95, Math.max(0.05, zones.embroideryHeight + offset)));
    let hit: THREE.Intersection | undefined;
    for (const fraction of fractions) {
      const height = box.min.y + (box.max.y - box.min.y) * fraction;
      hit = new THREE.Raycaster(new THREE.Vector3(0, height, box.max.z + 50), new THREE.Vector3(0, 0, -1)).intersectObjects(targets, false)[0];
      if (hit) break;
    }
    if (hit?.face && hit.object instanceof THREE.Mesh) {
      // The decal is built in the target mesh's own space, so convert the hit into it.
      const mesh = hit.object;
      const toLocal = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
      const worldNormal = hit.face.normal.clone().transformDirection(mesh.matrixWorld).normalize();
      const worldUp = new THREE.Vector3(0, 1, 0).addScaledVector(worldNormal, -worldNormal.y).normalize();
      const worldScale = mesh.getWorldScale(new THREE.Vector3());
      const width = Math.min(16, (box.max.x - box.min.x) * 0.42);
      setAnchor({
        anchor: {
          position: mesh.worldToLocal(hit.point.clone()).toArray() as Vec3,
          normal: worldNormal.clone().transformDirection(toLocal).toArray() as Vec3,
          up: worldUp.clone().transformDirection(toLocal).toArray() as Vec3,
          widthCm: width / worldScale.x,
          heightCm: (width * 0.28) / worldScale.y,
        },
        mesh,
      });
      decalTarget.current = mesh;
    } else {
      setAnchor(null);
    }

    const opening = parts.find((part) => part.zone === "band" || part.zone === "elastic");
    let openingCm: number | null = null;
    if (opening) {
      const openingBox = new THREE.Box3().setFromObject(opening.mesh);
      openingCm = Math.round(Math.PI * ((openingBox.max.x - openingBox.min.x + openingBox.max.z - openingBox.min.z) / 2) * 10) / 10;
    }
    onBuilt(
      { bounds: { min: box.min.toArray() as Vec3, max: box.max.toArray() as Vec3 }, zones: [...new Set(parts.map((part) => part.zone))], openingCm },
      String(parts.find((part) => part.zone === "outer")?.material.userData.appliedColour ?? "unmatched"),
    );
    invalidate();
  }, [root, parts, unitScale, scale.horizontal, scale.vertical, zones.embroideryHeight, onBuilt, invalidate]);

  const showEmbroidery = embroidery !== null && embroidery.name.length > 0 && anchor !== null;
  useEffect(() => {
    if (!showEmbroidery) onEmbroidery(false);
  }, [showEmbroidery, onEmbroidery]);

  return (
    <>
      <group ref={group}>
        <primitive object={root} />
      </group>
      {showEmbroidery
        ? createPortal(
            <EmbroideryDecal
              target={decalTarget}
              targetKey={`${anchor.mesh.uuid}-${scale.horizontal}-${scale.vertical}`}
              anchor={anchor.anchor}
              spec={embroidery}
              depthScale={1 / anchor.mesh.getWorldScale(new THREE.Vector3()).z}
              onReady={onEmbroidery}
            />,
            anchor.mesh,
          )
        : null}
    </>
  );
}
