"use client";

import { useState } from "react";

import { BonnetPreview } from "@/components/personalize/BonnetPreview";
import { LETTERING_STYLES, letteringFontVariables } from "@/components/personalize/fonts";
import { FALLBACK_SATIN } from "@/components/personalize/studio-design";
import type { StoredConfiguration } from "@/lib/customization/configuration";
import { parseCamera, parseTextures, parseZones } from "@/lib/customization/settings";
import { BAND_COLOURS, THREAD_COLOURS, type Personalization } from "@/lib/personalization/options";

import { BonnetViewer } from "./BonnetViewer";
import type { ViewerDesign } from "./types";

/** Rebuilds the exact design from an order's snapshot (not from today's product settings). */
function designFromSnapshot(personalization: Personalization, configuration: StoredConfiguration, satinHex: string | null): ViewerDesign {
  const satin = satinHex ?? FALLBACK_SATIN;
  const bandHex = configuration.construction.style === "BANDED" ? (BAND_COLOURS.find((entry) => entry.id === personalization.band)?.hex ?? null) : null;
  const thread = THREAD_COLOURS.find((entry) => entry.id === personalization.thread) ?? THREAD_COLOURS[0];
  const style = LETTERING_STYLES[personalization.font];
  return {
    construction: configuration.construction,
    modelUrl: configuration.modelUrl,
    modelBaseCircumferenceCm: null,
    zones: parseZones({}),
    textures: parseTextures({}),
    camera: parseCamera({}),
    headCircumferenceCm: configuration.headCircumferenceCm,
    appearance: { fabric: configuration.construction.fabric, satinHex: satin, liningHex: configuration.liningHex, bandHex, pattern: configuration.pattern },
    embroidery: {
      name: personalization.name,
      fontFamily: style.fontFamily,
      fontWeight: style.fontWeight,
      letterSpacingEm: Number.parseFloat(style.letterSpacing) || 0,
      uppercase: style.uppercase,
      threadHex: thread.hex,
      metallic: thread.metallic,
      motif: personalization.motif,
      motifDetailHex: bandHex ?? satin,
    },
  };
}

/** "View in 3D" for staff making an ordered bonnet. Loads three.js only when opened. */
export function OrderDesign3D({ personalization, configuration, satinHex }: { personalization: Personalization; configuration: StoredConfiguration; satinHex: string | null }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs uppercase tracking-[0.14em] underline underline-offset-4" data-testid="order-view-3d">
        View in 3D
      </button>
    );
  }
  return (
    <div className={`border border-line bg-[radial-gradient(ellipse_at_50%_38%,#fffdf9_0%,#f4ede3_55%,#e9dfd1_100%)] ${letteringFontVariables}`}>
      <BonnetViewer
        design={designFromSnapshot(personalization, configuration, satinHex)}
        label={`3D view of design ${configuration.id}`}
        className="h-[360px]"
        fallback={<BonnetPreview design={{ satinHex, ...personalization }} className="mx-auto w-full max-w-sm p-4" />}
      />
    </div>
  );
}
