import type { Construction } from "@/lib/customization/construction";
import type { OptionKind } from "@/lib/customization/options";
import type { CameraSettings, TextureSettings, ZoneSettings } from "@/lib/customization/settings";

/** One option row in the editor. `key` is a client-only id for React lists. */
export interface EditorOption {
  key: string;
  kind: OptionKind;
  code: string;
  label: string;
  description: string;
  /** GH₵ */
  price: number;
  hex: string | null;
  isAvailable: boolean;
  data: Record<string, unknown>;
}

export interface EditorState {
  status: "DRAFT" | "PUBLISHED";
  construction: Construction;
  modelUrl: string | null;
  modelBaseCircumferenceCm: number | null;
  modelVerified: boolean;
  zones: ZoneSettings;
  textures: TextureSettings;
  camera: CameraSettings;
  options: EditorOption[];
}

export interface EditorInitial extends EditorState {
  productId: string;
  productName: string;
  productSlug: string;
  productStatus: string;
  isPersonalizable: boolean;
  /** False until the studio has been saved once. */
  exists: boolean;
  /** Satin colours (variants) to preview with. */
  colours: { name: string; hex: string | null }[];
}
