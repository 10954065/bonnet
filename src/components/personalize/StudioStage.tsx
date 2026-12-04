"use client";

import { BonnetViewer } from "@/components/studio3d/BonnetViewer";
import type { ViewerDesign } from "@/components/studio3d/types";

import { BonnetPreview, type BonnetDesign } from "./BonnetPreview";

/**
 * The preview: the product's 3D model when its studio is published, the
 * illustrated preview otherwise (and as the no-WebGL fallback).
 */
export function StudioStage({
  design3d,
  design2d,
  modelVerified,
  uploadedModel,
  caption,
  onShare,
  shareLabel,
}: {
  design3d: ViewerDesign | null;
  design2d: BonnetDesign;
  modelVerified: boolean;
  uploadedModel: boolean;
  caption: string;
  onShare: () => void;
  shareLabel: string;
}) {
  const illustration = <BonnetPreview design={design2d} className="mx-auto max-h-[26svh] w-auto lg:max-h-none lg:w-full" />;
  const notice = design3d ? (
    <span className="inline-block bg-ivory/85 px-2.5 py-1 text-[0.62rem] uppercase tracking-[0.14em] text-muted backdrop-blur-sm" data-testid="model-notice">
      {modelVerified ? (uploadedModel ? "3D model of this bonnet" : "Modelled on this bonnet's pattern") : "Reference model"}
    </span>
  ) : null;

  return (
    <div className="relative overflow-hidden border border-line bg-[radial-gradient(ellipse_at_50%_38%,#fffdf9_0%,#f4ede3_55%,#e9dfd1_100%)]">
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 opacity-40" />
      {design3d ? (
        <BonnetViewer
          design={design3d}
          fallback={<div className="mx-auto w-full max-w-[560px] px-6 pt-6">{illustration}</div>}
          label={`3D preview: ${caption}`}
          className="h-[46svh] min-h-[320px] sm:h-[54svh] lg:h-[min(74svh,720px)]"
          notice={notice}
        />
      ) : (
        <>
          <p className="eyebrow absolute left-5 top-5 hidden text-muted sm:block">Live preview</p>
          <div className="mx-auto w-full max-w-[720px] px-6 pt-3 sm:pt-6 lg:px-10 lg:pt-12">{illustration}</div>
        </>
      )}
      <div className="relative flex items-center justify-between gap-4 border-t border-line/70 bg-ivory/60 px-4 py-2 text-xs text-muted sm:px-5 sm:py-3">
        <span className="truncate" data-testid="stage-caption">
          {caption}
        </span>
        <button type="button" onClick={onShare} className="shrink-0 underline-offset-4 hover:text-espresso hover:underline">
          {shareLabel}
        </button>
      </div>
    </div>
  );
}
