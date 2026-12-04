import type { ViewerDesign } from "@/components/studio3d/types";
import { headCircumferenceOf, type StudioOption } from "@/lib/customization/options";
import type { StudioCustomization } from "@/lib/customization/settings";
import { BAND_COLOURS, THREAD_COLOURS, type BandColourId, type LetteringFontId, type MotifId, type ThreadColourId } from "@/lib/personalization/options";

import { LETTERING_STYLES } from "./fonts";

export const FALLBACK_SATIN = "#C9A9A6";

export interface StudioChoices {
  satinHex: string | null;
  name: string | null;
  font: LetteringFontId;
  thread: ThreadColourId;
  band: BandColourId;
  motif: MotifId;
  size: StudioOption | null;
  lining: StudioOption | null;
  pattern: StudioOption | null;
}

const validHex = (value: string | null | undefined) => (value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : null);

/** Turns the studio's choices into what the 3D viewer draws. */
export function toViewerDesign(studio: StudioCustomization, choices: StudioChoices): ViewerDesign {
  const satinHex = validHex(choices.satinHex) ?? FALLBACK_SATIN;
  const bandHex = studio.construction.style === "BANDED" ? (BAND_COLOURS.find((entry) => entry.id === choices.band)?.hex ?? null) : null;
  const thread = THREAD_COLOURS.find((entry) => entry.id === choices.thread) ?? THREAD_COLOURS[0];
  const style = LETTERING_STYLES[choices.font];
  const sizeModel = choices.size?.size?.modelUrl ?? null;

  return {
    construction: studio.construction,
    modelUrl: sizeModel ?? studio.modelUrl,
    // A size with its own model needs no fitting; otherwise fit from the size the main model was made at.
    modelBaseCircumferenceCm: sizeModel ? headCircumferenceOf(choices.size?.size) : studio.modelBaseCircumferenceCm,
    zones: studio.zones,
    textures: studio.textures,
    camera: studio.camera,
    headCircumferenceCm: headCircumferenceOf(choices.size?.size),
    appearance: {
      fabric: studio.construction.fabric,
      satinHex,
      liningHex: validHex(choices.lining?.hex),
      bandHex,
      pattern: choices.pattern?.pattern ? { ...choices.pattern.pattern, inkHex: validHex(choices.pattern.hex) } : null,
    },
    embroidery: choices.name
      ? {
          name: choices.name,
          fontFamily: style.fontFamily,
          fontWeight: style.fontWeight,
          letterSpacingEm: Number.parseFloat(style.letterSpacing) || 0,
          uppercase: style.uppercase,
          threadHex: thread.hex,
          metallic: thread.metallic,
          motif: choices.motif,
          motifDetailHex: bandHex ?? satinHex,
        }
      : null,
  };
}
