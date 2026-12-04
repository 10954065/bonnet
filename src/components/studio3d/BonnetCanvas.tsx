"use client";

import { CameraControls, CameraControlsImpl, ContactShadows, Environment, Lightformer, PerformanceMonitor, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type ReactNode, type RefObject } from "react";
import * as THREE from "three";

import type { BonnetGeometry, GeometryQuality, Vec3 } from "@/lib/customization/geometry";

import type { CustomMaps } from "./materials";
import { ParametricBonnet } from "./ParametricBonnet";
import type { ViewerApi, ViewerDesign, ViewerReport, ViewName } from "./types";
import { UploadedBonnet } from "./UploadedBonnet";

export interface BonnetCanvasProps {
  design: ViewerDesign;
  quality: GeometryQuality;
  apiRef: MutableRefObject<ViewerApi | null>;
  report: (facts: Partial<ViewerReport>) => void;
  reducedMotion: boolean;
  label: string;
  /**
   * Homepage showcase: the bonnet turns slowly on its own and only a mouse drag moves it,
   * so the wheel and touch keep scrolling the page. `paused` stops the sway and continuous rendering while off screen.
   */
  showcase?: { paused: boolean };
}

interface Frame {
  centre: THREE.Vector3;
  radius: number;
  floorY: number;
}

const DEG = Math.PI / 180;
/** Showcase sway: how far either side of the front it turns (radians) and how fast (radians of phase per second). */
const SHOWCASE_SWAY = 0.5;
const SHOWCASE_SWAY_SPEED = 0.38;
/** Pause after someone lets go before the showcase starts turning again. */
const SHOWCASE_RESUME_MS = 2500;

/**
 * Sways the camera gently either side of the front while `turning` is set, so
 * the embroidered name stays in view. It picks up from wherever the camera is
 * (after a drag, from the angle it was left at), so it never jumps.
 */
/**
 * camera-controls sets `touch-action: none` on the element it listens to, which
 * would stop phones scrolling past the showcase. Its touch actions are all off
 * there, so hand touch back to the browser.
 */
function ScrollFriendly() {
  const getState = useThree((state) => state.get);
  useEffect(() => {
    const release = () => {
      const element = getState().events.connected as HTMLElement | undefined;
      if (element) element.style.touchAction = "auto";
    };
    release();
    const frame = requestAnimationFrame(release);
    return () => cancelAnimationFrame(frame);
  }, [getState]);
  return null;
}

function swayFrom(azimuth: number): { centre: number; phase: number } {
  const facing = Math.atan2(Math.sin(azimuth), Math.cos(azimuth));
  if (Math.abs(facing) <= SHOWCASE_SWAY) return { centre: azimuth - facing, phase: Math.asin(facing / SHOWCASE_SWAY) };
  return { centre: azimuth, phase: 0 };
}

function AutoTurn({ controls, turning, paused }: { controls: RefObject<CameraControlsImpl | null>; turning: RefObject<boolean>; paused: boolean }) {
  const sway = useRef<{ centre: number; phase: number } | null>(null);
  useFrame((_, delta) => {
    const control = controls.current;
    // Off screen the canvas only draws when something changes; turning would keep it drawing.
    if (paused) return;
    if (!control || !turning.current) {
      sway.current = null;
      return;
    }
    sway.current ??= swayFrom(control.azimuthAngle);
    sway.current.phase += Math.min(delta, 0.05) * SHOWCASE_SWAY_SPEED;
    void control.rotateTo(sway.current.centre + Math.sin(sway.current.phase) * SHOWCASE_SWAY, control.polarAngle, false);
  });
  return null;
}

/** Narrow (portrait) viewers need the camera further back so the whole bonnet fits across. */
function aspectFit(aspect: number): number {
  return Math.max(1, 1.2 / Math.max(0.3, aspect));
}

function AspectWatcher({ onAspect }: { onAspect: (aspect: number) => void }) {
  const width = useThree((state) => state.size.width);
  const height = useThree((state) => state.size.height);
  useEffect(() => {
    if (width > 0 && height > 0) onAspect(width / height);
  }, [width, height, onAspect]);
  return null;
}

function frameFrom(bounds: { min: Vec3; max: Vec3 }): Frame {
  const min = new THREE.Vector3(...bounds.min);
  const max = new THREE.Vector3(...bounds.max);
  const centre = min.clone().add(max).multiplyScalar(0.5);
  return { centre, radius: Math.max(1, max.clone().sub(min).length() / 2), floorY: min.y };
}

type MapUrls = { normal: string | null; roughness: string | null; ao: string | null; print: string | null };
const NO_MAPS: CustomMaps = {};

/** Loads the admin's fabric maps and uploaded print — only rendered when at least one is set. */
function LoadedMaps({ urls, list, children }: { urls: MapUrls; list: string[]; children: (maps: CustomMaps) => ReactNode }) {
  const loaded = useTexture(list) as THREE.Texture[];
  const maps = useMemo(() => {
    const byUrl = new Map(list.map((url, index) => [url, loaded[index]]));
    for (const texture of byUrl.values()) {
      texture.wrapS = THREE.RepeatWrapping;
      texture.wrapT = THREE.RepeatWrapping;
    }
    const pick = (url: string | null) => (url ? (byUrl.get(url) ?? null) : null);
    const print = pick(urls.print);
    if (print) print.colorSpace = THREE.SRGBColorSpace;
    return { normal: pick(urls.normal), roughness: pick(urls.roughness), ao: pick(urls.ao), print };
  }, [loaded, list, urls]);
  return <>{children(maps)}</>;
}

function WithMaps({ urls, children }: { urls: MapUrls; children: (maps: CustomMaps) => ReactNode }) {
  const list = useMemo(() => [urls.normal, urls.roughness, urls.ao, urls.print].filter((url): url is string => Boolean(url)), [urls]);
  if (list.length === 0) return <>{children(NO_MAPS)}</>;
  return <LoadedMaps urls={urls} list={list}>{children}</LoadedMaps>;
}

function Bonnet({ design, quality, onFrame, report }: { design: ViewerDesign; quality: GeometryQuality; onFrame: (frame: Frame) => void; report: BonnetCanvasProps["report"] }) {
  const printUrl = design.appearance.pattern?.style === "image" ? design.appearance.pattern.imageUrl : null;
  const urls = useMemo<MapUrls>(
    () => ({ normal: design.textures.normalUrl, roughness: design.textures.roughnessUrl, ao: design.textures.aoUrl, print: printUrl }),
    [design.textures.normalUrl, design.textures.roughnessUrl, design.textures.aoUrl, printUrl],
  );
  return <WithMaps urls={urls}>{(maps) => <BonnetModel design={design} quality={quality} maps={maps} onFrame={onFrame} report={report} />}</WithMaps>;
}

function BonnetModel({
  design,
  quality,
  maps,
  onFrame,
  report,
}: {
  design: ViewerDesign;
  quality: GeometryQuality;
  maps: CustomMaps;
  onFrame: (frame: Frame) => void;
  report: BonnetCanvasProps["report"];
}) {
  const onEmbroidery = useCallback((shown: boolean) => report({ embroidery: shown }), [report]);
  const onParametric = useCallback(
    (geometry: BonnetGeometry, colour: string) => {
      onFrame(frameFrom(geometry.bounds));
      report({
        status: "ready",
        source: "reference",
        zones: Object.keys(geometry.zones),
        outerColour: colour,
        openingCm: Math.round(geometry.metrics.openingCircumferenceCm * 10) / 10,
      });
    },
    [onFrame, report],
  );
  const onUploaded = useCallback(
    (info: { bounds: { min: Vec3; max: Vec3 }; zones: string[]; openingCm: number | null }, colour: string) => {
      onFrame(frameFrom(info.bounds));
      report({ status: "ready", source: "uploaded", zones: info.zones, outerColour: colour, openingCm: info.openingCm });
    },
    [onFrame, report],
  );

  if (design.modelUrl) {
    // Sizes without their own model are fitted from the size the model was made at (width scales fully, depth gently).
    const ratio = design.modelBaseCircumferenceCm ? design.headCircumferenceCm / design.modelBaseCircumferenceCm : 1;
    return (
      <UploadedBonnet
        url={design.modelUrl}
        zones={design.zones}
        scale={{ horizontal: ratio, vertical: Math.sqrt(ratio) }}
        appearance={design.appearance}
        maps={maps}
        uvUnitCm={design.textures.uvUnitCm}
        tileCm={design.textures.tileCm}
        embroidery={design.embroidery}
        onBuilt={onUploaded}
        onEmbroidery={onEmbroidery}
      />
    );
  }
  return (
    <ParametricBonnet
      construction={design.construction}
      headCircumferenceCm={design.headCircumferenceCm}
      quality={quality}
      appearance={design.appearance}
      maps={maps}
      tileCm={design.textures.tileCm}
      embroidery={design.embroidery}
      onBuilt={onParametric}
      onEmbroidery={onEmbroidery}
    />
  );
}

/** Soft studio lighting built from light panels — no HDR files to download. */
function StudioLights({ radius }: { radius: number }) {
  return (
    <>
      <Environment resolution={256} frames={1}>
        <Lightformer form="rect" intensity={3.2} position={[-5, 4, 6]} scale={[6, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.4} position={[6, 1.5, 3]} scale={[4, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={2.4} position={[0, 4, -8]} scale={[12, 3, 1]} target={[0, 0, 0]} />
        <Lightformer form="circle" intensity={1.2} position={[0, 9, 0]} rotation-x={Math.PI / 2} scale={8} />
        <Lightformer form="rect" intensity={0.35} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} color="#f3e7d8" />
      </Environment>
      <ambientLight intensity={0.12} />
      <directionalLight
        castShadow
        intensity={1.1}
        position={[radius * 1.6, radius * 2.6, radius * 2.2]}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.08}
        shadow-camera-left={-radius * 1.6}
        shadow-camera-right={radius * 1.6}
        shadow-camera-top={radius * 1.6}
        shadow-camera-bottom={-radius * 1.6}
        shadow-camera-near={radius * 0.5}
        shadow-camera-far={radius * 8}
      />
    </>
  );
}

function cameraPose(view: ViewName, frame: Frame, distance: number): { position: THREE.Vector3; target: THREE.Vector3 } {
  const { centre, radius } = frame;
  if (view === "inside") {
    return { position: centre.clone().add(new THREE.Vector3(0, -radius * 2.1, radius * 0.35)), target: centre.clone().add(new THREE.Vector3(0, radius * 0.15, 0)) };
  }
  const angles: Record<Exclude<ViewName, "inside">, [number, number]> = { front: [0, 10], back: [180, 10], side: [90, 8], top: [0, 72] };
  const [azimuth, elevation] = angles[view];
  return { position: spherical(centre, radius * distance, azimuth * DEG, elevation * DEG), target: centre.clone() };
}

function spherical(centre: THREE.Vector3, distance: number, azimuth: number, elevation: number): THREE.Vector3 {
  return centre.clone().add(new THREE.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation)).multiplyScalar(distance));
}

export default function BonnetCanvas({ design, quality, apiRef, report, reducedMotion, label, showcase }: BonnetCanvasProps) {
  const controls = useRef<CameraControlsImpl>(null);
  const turning = useRef(Boolean(showcase) && !reducedMotion);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [dpr, setDpr] = useState(quality === "high" ? 2 : 1.5);
  const [aspect, setAspect] = useState(1.3);
  const fit = aspectFit(aspect);
  const framed = useRef(false);
  const animate = !reducedMotion;
  const camera = design.camera;

  const onFrame = useCallback((next: Frame) => {
    setFrame((previous) =>
      previous && previous.centre.distanceTo(next.centre) < 0.01 && Math.abs(previous.radius - next.radius) < 0.01 && previous.floorY === next.floorY ? previous : next,
    );
  }, []);

  const goDefault = useCallback(
    (transition: boolean) => {
      const control = controls.current;
      if (!control || !frame) return;
      const position = spherical(frame.centre, frame.radius * camera.distance * fit, camera.azimuthDeg * DEG, camera.elevationDeg * DEG);
      void control.setLookAt(position.x, position.y, position.z, frame.centre.x, frame.centre.y, frame.centre.z, transition);
      report({ view: "custom" });
    },
    [frame, camera.distance, camera.azimuthDeg, camera.elevationDeg, fit, report],
  );

  // Frame the bonnet once it exists; later size changes keep the customer's angle.
  useEffect(() => {
    if (!frame || !controls.current) return;
    const control = controls.current;
    control.minDistance = frame.radius * 0.9;
    control.maxDistance = frame.radius * 5 * fit;
    if (!framed.current) {
      framed.current = true;
      goDefault(false);
    } else {
      void control.setTarget(frame.centre.x, frame.centre.y, frame.centre.z, animate);
    }
  }, [frame, goDefault, animate, fit]);

  useEffect(() => {
    apiRef.current = {
      setView: (view) => {
        const control = controls.current;
        if (!control || !frame) return;
        const pose = cameraPose(view, frame, camera.distance * fit);
        void control.setLookAt(pose.position.x, pose.position.y, pose.position.z, pose.target.x, pose.target.y, pose.target.z, animate);
        report({ view });
      },
      zoom: (direction) => {
        if (!frame) return;
        void controls.current?.dolly(direction * frame.radius * 0.4, animate);
      },
      rotate: (direction) => void controls.current?.rotate(direction * (Math.PI / 6), 0, animate),
      reset: () => goDefault(animate),
      currentAngles: () => {
        const control = controls.current;
        if (!control || !frame) return null;
        return {
          azimuthDeg: Math.round(((control.azimuthAngle / DEG + 540) % 360) - 180),
          elevationDeg: Math.round(90 - control.polarAngle / DEG),
          distance: Math.round((control.distance / frame.radius) * 100) / 100,
        };
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, frame, camera.distance, fit, animate, goDefault, report]);

  const reportCamera = useCallback(() => {
    const control = controls.current;
    if (!control || !frame) return;
    report({
      azimuthDeg: Math.round(((control.azimuthAngle / DEG + 540) % 360) - 180),
      elevationDeg: Math.round(90 - control.polarAngle / DEG),
      distance: Math.round((control.distance / frame.radius) * 100) / 100,
    });
  }, [frame, report]);

  useEffect(
    () => () => {
      if (resumeTimer.current) clearTimeout(resumeTimer.current);
    },
    [],
  );

  const onControlStart = () => {
    report({ view: "custom" });
    if (!showcase) return;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    turning.current = false;
  };
  const onControlEnd = () => {
    if (!showcase || reducedMotion) return;
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => {
      turning.current = true;
    }, SHOWCASE_RESUME_MS);
  };

  const { ACTION } = CameraControlsImpl;
  const mouseButtons = showcase
    ? { left: ACTION.ROTATE, middle: ACTION.NONE, right: ACTION.NONE, wheel: ACTION.NONE }
    : { left: ACTION.ROTATE, middle: ACTION.DOLLY, right: ACTION.NONE, wheel: ACTION.DOLLY };
  const touches = showcase
    ? { one: ACTION.NONE, two: ACTION.NONE, three: ACTION.NONE }
    : { one: ACTION.TOUCH_ROTATE, two: ACTION.TOUCH_DOLLY, three: ACTION.NONE };
  // Off screen the showcase still draws when its scene changes (so its first frame is ready before it is seen), then rests.
  const frameloop = showcase && !showcase.paused ? "always" : "demand";

  return (
    <Canvas
      shadows
      dpr={dpr}
      frameloop={frameloop}
      camera={{ fov: 30, near: 0.5, far: 2000, position: [0, 12, 70] }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => {
        // Neutral tone mapping keeps the satin colours true to the swatches.
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
      }}
      aria-label={label}
      role="img"
      data-testid="bonnet-canvas"
    >
      <AspectWatcher onAspect={setAspect} />
      <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(quality === "high" ? 2 : 1.5)} />
      <StudioLights radius={frame?.radius ?? 20} />
      <Suspense fallback={null}>
        <Bonnet design={design} quality={quality} onFrame={onFrame} report={report} />
      </Suspense>
      {frame ? (
        <ContactShadows
          position={[frame.centre.x, frame.floorY - 0.2, frame.centre.z]}
          scale={frame.radius * 5}
          far={frame.radius * 1.4}
          blur={2.6}
          opacity={0.45}
          resolution={512}
          color="#3a2a20"
        />
      ) : null}
      <CameraControls
        ref={controls}
        makeDefault
        minPolarAngle={0.02}
        maxPolarAngle={Math.PI - 0.02}
        smoothTime={reducedMotion ? 0 : 0.35}
        dollySpeed={0.6}
        truckSpeed={0}
        mouseButtons={mouseButtons}
        touches={touches}
        onChange={reportCamera}
        onStart={onControlStart}
        onEnd={onControlEnd}
      />
      {showcase ? (
        <>
          <AutoTurn controls={controls} turning={turning} paused={showcase.paused} />
          <ScrollFriendly />
        </>
      ) : null}
    </Canvas>
  );
}
