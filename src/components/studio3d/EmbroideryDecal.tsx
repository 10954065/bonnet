"use client";

import { Decal } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

import type { SurfaceAnchor } from "@/lib/customization/geometry";

import { createEmbroideryTextures, type EmbroiderySpec, type EmbroideryTextures } from "./embroidery";

/** Depth of the projection box, cm — deep enough to wrap over folds, shallow enough not to reach the back. */
const PROJECTION_DEPTH_CM = 4;

function disposeTextures(textures: EmbroideryTextures | null) {
  textures?.map.dispose();
  textures?.normalMap.dispose();
}

/**
 * Projects the embroidery onto the fabric. Because it is a projected decal,
 * the lettering bends over the gathers and ripples beneath it.
 */
export function EmbroideryDecal({
  target,
  targetKey,
  anchor,
  spec,
  depthScale = 1,
  onReady,
}: {
  target: RefObject<THREE.Mesh | null>;
  /** Changes whenever the target's geometry is rebuilt, so the decal is re-projected. */
  targetKey: string;
  anchor: SurfaceAnchor;
  spec: Omit<EmbroiderySpec, "aspect">;
  /** Converts the projection depth (cm) into the target mesh's own units. */
  depthScale?: number;
  onReady?: (shown: boolean) => void;
}) {
  const invalidate = useThree((state) => state.invalidate);
  const [textures, setTextures] = useState<EmbroideryTextures | null>(null);
  const current = useRef<EmbroideryTextures | null>(null);
  const aspect = anchor.widthCm / anchor.heightCm;
  const specKey = JSON.stringify(spec);

  useEffect(() => {
    let cancelled = false;
    createEmbroideryTextures({ ...spec, aspect })
      .then((made) => {
        if (cancelled) return disposeTextures(made);
        const previous = current.current;
        current.current = made;
        setTextures(made);
        // Keep the old textures until the new ones are on screen, so the name never blinks.
        requestAnimationFrame(() => disposeTextures(previous));
        invalidate();
        onReady?.(true);
      })
      .catch(() => onReady?.(false));
    return () => {
      cancelled = true;
    };
    // specKey captures every field of spec.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [specKey, aspect, invalidate]);

  useEffect(() => () => disposeTextures(current.current), []);

  const rotation = useMemo(() => {
    const z = new THREE.Vector3(...anchor.normal);
    const y = new THREE.Vector3(...anchor.up);
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    return new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  }, [anchor]);

  if (!textures) return null;
  const metallic = spec.metallic;
  return (
    <Decal
      key={targetKey}
      mesh={target as RefObject<THREE.Mesh>}
      position={anchor.position}
      rotation={rotation}
      scale={[anchor.widthCm, anchor.heightCm, PROJECTION_DEPTH_CM * depthScale]}
    >
      <meshStandardMaterial
        map={textures.map}
        normalMap={textures.normalMap}
        normalScale={new THREE.Vector2(0.9, 0.9)}
        transparent
        alphaTest={0.08}
        roughness={metallic ? 0.3 : 0.55}
        metalness={metallic ? 0.6 : 0}
        polygonOffset
        polygonOffsetFactor={-6}
        depthTest
        depthWrite={false}
      />
    </Decal>
  );
}
