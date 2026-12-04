"use client";

import { useActionState, useRef, useState } from "react";

import { AdminField, FormNotice, Panel, StatusBadge, adminButton, adminButtonGhost, adminInput } from "@/components/admin/ui";
import { DEFAULT_PERSONALIZATION, nameSchema } from "@/lib/personalization/options";
import { BonnetPreview } from "@/components/personalize/BonnetPreview";
import { letteringFontVariables } from "@/components/personalize/fonts";
import { toViewerDesign } from "@/components/personalize/studio-design";
import { BonnetViewer } from "@/components/studio3d/BonnetViewer";
import type { ViewerApi } from "@/components/studio3d/types";
import { IDLE } from "@/lib/admin/form";
import { saveCustomization } from "@/lib/admin/customization-actions";
import { parsePatternData, parseSizeData, type StudioOption } from "@/lib/customization/options";
import type { StudioCustomization } from "@/lib/customization/settings";
import { cn } from "@/lib/utils";

import { ConstructionFields } from "./ConstructionFields";
import { ModelFields } from "./ModelFields";
import { OptionsEditor } from "./OptionsEditor";
import type { EditorInitial, EditorOption, EditorState } from "./types";

function toStudioOption(option: EditorOption): StudioOption {
  return {
    kind: option.kind,
    code: option.code,
    label: option.label || "(unnamed)",
    description: option.description || null,
    pricePesewas: Math.round(option.price * 100),
    hex: option.hex,
    available: option.isAvailable,
    size: option.kind === "SIZE" ? parseSizeData(option.data) : null,
    pattern: option.kind === "PATTERN" ? parsePatternData(option.data) : null,
  };
}

/** What gets submitted: the editor state without client-only keys. */
function payloadOf(state: EditorState) {
  return { ...state, options: state.options.map((option) => ({ kind: option.kind, code: option.code, label: option.label, description: option.description, price: option.price, hex: option.hex, isAvailable: option.isAvailable, data: option.data })) };
}

export function CustomizationEditor({ initial }: { initial: EditorInitial }) {
  const [state, action, pending] = useActionState(saveCustomization, IDLE);
  const [editor, setEditor] = useState<EditorState>(() => ({
    status: initial.status,
    construction: initial.construction,
    modelUrl: initial.modelUrl,
    modelBaseCircumferenceCm: initial.modelBaseCircumferenceCm,
    modelVerified: initial.modelVerified,
    zones: initial.zones,
    textures: initial.textures,
    camera: initial.camera,
    options: initial.options,
  }));
  const set = <K extends keyof EditorState>(key: K, value: EditorState[K]) => setEditor((current) => ({ ...current, [key]: value }));
  const viewer = useRef<ViewerApi | null>(null);
  const [cameraNote, setCameraNote] = useState<string | null>(null);

  // Preview choices (not saved).
  const [colour, setColour] = useState(initial.colours.find((entry) => entry.hex)?.hex ?? "#C9A9A6");
  const [previewName, setPreviewName] = useState("Ama");
  const [previewSize, setPreviewSize] = useState("");
  const [previewPattern, setPreviewPattern] = useState("");
  const [previewLining, setPreviewLining] = useState("");

  const studioOptions = editor.options.filter((option) => option.code).map(toStudioOption);
  const find = (kind: StudioOption["kind"], code: string) => studioOptions.find((option) => option.kind === kind && option.code === code) ?? null;
  const studio: StudioCustomization = {
    construction: editor.construction,
    modelUrl: editor.modelUrl,
    modelBaseCircumferenceCm: editor.modelBaseCircumferenceCm,
    modelVerified: editor.modelVerified,
    zones: editor.zones,
    textures: editor.textures,
    camera: editor.camera,
    options: studioOptions,
  };
  const name = nameSchema.safeParse(previewName);
  const design = toViewerDesign(studio, {
    satinHex: colour,
    name: name.success ? name.data : null,
    ...DEFAULT_PERSONALIZATION,
    size: find("SIZE", previewSize),
    lining: find("LINING", previewLining),
    pattern: find("PATTERN", previewPattern),
  });

  const useCurrentView = () => {
    const angles = viewer.current?.currentAngles();
    if (!angles) return;
    set("camera", {
      azimuthDeg: Math.max(-180, Math.min(180, angles.azimuthDeg)),
      elevationDeg: Math.max(-10, Math.min(80, angles.elevationDeg)),
      distance: Math.max(1.2, Math.min(5, angles.distance)),
    });
    setCameraNote("Saved as the opening view once you save.");
  };

  const select = (label: string, value: string, onChange: (value: string) => void, kind: StudioOption["kind"], none: string) => (
    <label className="flex flex-col gap-1 text-[0.68rem] uppercase tracking-[0.14em] text-muted">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)} className={`${adminInput} h-9 normal-case tracking-normal`}>
        <option value="">{none}</option>
        {studioOptions
          .filter((option) => option.kind === kind)
          .map((option) => (
            <option key={option.code} value={option.code}>
              {option.label}
            </option>
          ))}
      </select>
    </label>
  );

  return (
    <form action={action} className={cn("grid gap-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]", letteringFontVariables)}>
      <input type="hidden" name="productId" value={initial.productId} />
      <input type="hidden" name="payload" value={JSON.stringify(payloadOf(editor))} />

      <div className="min-w-0 space-y-6">
        <Panel title="Status">
          <div className="space-y-4">
            {!initial.isPersonalizable ? (
              <p className="border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
                This product isn&apos;t offered in the personalisation studio yet. Tick “Offer this in the personalisation studio” on the product before publishing.
              </p>
            ) : null}
            <div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Studio status">
              {(["DRAFT", "PUBLISHED"] as const).map((status) => (
                <label key={status} className={cn("flex cursor-pointer items-center gap-2 border px-4 py-2.5 text-sm", editor.status === status ? "border-espresso bg-cream" : "border-line")}>
                  <input type="radio" name="status-choice" checked={editor.status === status} onChange={() => set("status", status)} className="accent-espresso" />
                  {status === "DRAFT" ? "Draft — hidden from customers" : "Published — live in the studio"}
                </label>
              ))}
            </div>
          </div>
        </Panel>
        <Panel title="Construction">
          <ConstructionFields value={editor.construction} onChange={(value) => set("construction", value)} />
        </Panel>
        <Panel title="3D model & materials">
          <ModelFields
            modelUrl={editor.modelUrl}
            baseCircumference={editor.modelBaseCircumferenceCm}
            verified={editor.modelVerified}
            zones={editor.zones}
            textures={editor.textures}
            onModel={(url) => set("modelUrl", url)}
            onBaseCircumference={(value) => set("modelBaseCircumferenceCm", value)}
            onVerified={(value) => set("modelVerified", value)}
            onZones={(value) => set("zones", value)}
            onTextures={(value) => set("textures", value)}
          />
        </Panel>
        <Panel title="Options & prices">
          <OptionsEditor options={editor.options} onChange={(value) => set("options", value)} />
        </Panel>
        <div className="sticky bottom-0 z-10 -mx-1 space-y-3 border-t border-line bg-ivory/95 px-1 py-4 backdrop-blur-sm">
          <FormNotice state={state} />
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className={adminButton} disabled={pending} data-testid="save-customization">
              {pending ? "Saving…" : editor.status === "PUBLISHED" ? "Save & publish" : "Save draft"}
            </button>
            <StatusBadge status={editor.status === "PUBLISHED" ? "ACTIVE" : "DRAFT"} label={editor.status === "PUBLISHED" ? "Published" : "Draft"} />
          </div>
        </div>
      </div>

      <div className="min-w-0">
        <div className="space-y-3 xl:sticky xl:top-6">
          <Panel title="Live preview">
            <div className="relative overflow-hidden border border-line bg-[radial-gradient(ellipse_at_50%_38%,#fffdf9_0%,#f4ede3_55%,#e9dfd1_100%)]">
              <BonnetViewer
                design={design}
                apiRef={viewer}
                label={`3D preview of ${initial.productName}`}
                className="h-[420px] sm:h-[520px]"
                fallback={<BonnetPreview design={{ satinHex: colour, name: previewName, ...DEFAULT_PERSONALIZATION }} className="mx-auto w-full max-w-md p-6" />}
              />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="flex flex-col gap-1 text-[0.68rem] uppercase tracking-[0.14em] text-muted">
                Satin
                <select value={colour} onChange={(event) => setColour(event.target.value)} className={`${adminInput} h-9 normal-case tracking-normal`}>
                  {initial.colours
                    .filter((entry) => entry.hex)
                    .map((entry) => (
                      <option key={entry.name} value={entry.hex!}>
                        {entry.name}
                      </option>
                    ))}
                </select>
              </label>
              {select("Size", previewSize, setPreviewSize, "SIZE", "Default (56 cm)")}
              {select("Pattern", previewPattern, setPreviewPattern, "PATTERN", "Plain satin")}
              {select("Lining", previewLining, setPreviewLining, "LINING", "Matches the satin")}
              <AdminField label="Name" htmlFor="preview-name" className="sm:col-span-2">
                <input id="preview-name" value={previewName} onChange={(event) => setPreviewName(event.target.value)} className={`${adminInput} h-9`} />
              </AdminField>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button type="button" className={adminButtonGhost} onClick={useCurrentView} data-testid="use-current-view">
                Use this view as the opening view
              </button>
              <span className="text-xs text-muted">
                {cameraNote ?? `Opening view: ${editor.camera.azimuthDeg}° around, ${editor.camera.elevationDeg}° up, ${editor.camera.distance}× away`}
              </span>
            </div>
          </Panel>
        </div>
      </div>
    </form>
  );
}
