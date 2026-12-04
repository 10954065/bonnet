import type { Construction } from "@/lib/customization/construction";
import type { CameraSettings, TextureSettings, ZoneSettings } from "@/lib/customization/settings";

import type { EmbroiderySpec } from "./embroidery";
import type { FabricAppearance } from "./materials";

/** Everything the 3D viewer needs to draw one design. */
export interface ViewerDesign {
  construction: Construction;
  /** Uploaded GLB to show instead of the reference model (the size's own model when it has one). */
  modelUrl: string | null;
  /** Head circumference the uploaded model was made at; null when unknown (no size fitting then). */
  modelBaseCircumferenceCm: number | null;
  zones: ZoneSettings;
  textures: TextureSettings;
  camera: CameraSettings;
  headCircumferenceCm: number;
  appearance: Omit<FabricAppearance, "uvUnitCm" | "tileCm">;
  /** Null hides the embroidery (e.g. before a name is typed). */
  embroidery: Omit<EmbroiderySpec, "aspect"> | null;
}

export type ViewName = "front" | "back" | "side" | "top" | "inside";

/** Imperative controls used by the buttons around the canvas. */
export interface ViewerApi {
  setView: (view: ViewName) => void;
  zoom: (direction: 1 | -1) => void;
  rotate: (direction: 1 | -1) => void;
  reset: () => void;
  /** Current camera angles, for "use this view" in the admin. */
  currentAngles: () => { azimuthDeg: number; elevationDeg: number; distance: number } | null;
}

/** Live facts about what is on screen, mirrored to data-* attributes for tests and support. */
export interface ViewerReport {
  status: "loading" | "ready" | "error";
  source: "reference" | "uploaded";
  view: ViewName | "custom";
  zones: string[];
  outerColour: string;
  openingCm: number | null;
  embroidery: boolean;
  azimuthDeg: number;
  elevationDeg: number;
  distance: number;
}
