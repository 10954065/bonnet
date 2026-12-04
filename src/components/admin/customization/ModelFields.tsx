"use client";

import { Box, ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { AdminField, adminButtonGhost, adminInput } from "@/components/admin/ui";
import { uploadImage } from "@/lib/admin/upload-actions";
import { ZONE_IDS, zoneForName, type MaterialZone, type TextureSettings, type ZoneSettings } from "@/lib/customization/settings";

const ZONE_LABELS: Record<MaterialZone, string> = {
  outer: "Outer fabric",
  lining: "Lining",
  band: "Band",
  ruffle: "Ruffle / frill",
  elastic: "Elastic casing",
  stitching: "Stitching",
};

type UploadResponse = { ok: true; url: string; meshNames: string[]; materialNames: string[] } | { ok: false; error: string };

/** Uploads a GLB through the model endpoint (its own 20 MB limit). */
async function uploadModel(file: File): Promise<UploadResponse> {
  const form = new FormData();
  form.set("file", file);
  try {
    const response = await fetch("/api/admin/models", { method: "POST", body: form });
    return (await response.json()) as UploadResponse;
  } catch {
    return { ok: false, error: "The upload didn't go through. Please try again." };
  }
}

export function ModelUpload({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: string | null;
  onChange: (url: string | null, parts?: string[]) => void;
  testId?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handle(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    const result = await uploadModel(file);
    setBusy(false);
    if (input.current) input.current.value = "";
    if (result.ok) onChange(result.url, [...result.meshNames, ...result.materialNames]);
    else setError(result.error);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept=".glb,model/gltf-binary" hidden onChange={(event) => void handle(event.target.files)} data-testid={testId} />
        <button type="button" className={adminButtonGhost} disabled={busy} onClick={() => input.current?.click()}>
          <Box size={15} aria-hidden="true" /> {busy ? "Uploading…" : value ? `Replace ${label}` : `Upload ${label}`}
        </button>
        {value ? (
          <>
            <span className="min-w-0 truncate text-xs text-muted" title={value}>
              {value.split("/").pop()}
            </span>
            <button type="button" onClick={() => onChange(null)} className="flex items-center gap-1 text-xs text-danger" aria-label={`Remove ${label}`}>
              <Trash2 size={13} aria-hidden="true" /> Remove
            </button>
          </>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function MapUpload({ label, value, onChange }: { label: string; value: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function handle(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("file", file);
    const result = await uploadImage(form).catch(() => ({ ok: false as const, error: "Upload failed. Please try again." }));
    setBusy(false);
    if (input.current) input.current.value = "";
    if (result.ok) onChange(result.url);
    else setError(result.error);
  }
  return (
    <div className="border border-line p-3">
      <p className="text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">{label}</p>
      <div className="mt-2 flex items-center gap-2">
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(event) => void handle(event.target.files)} />
        <button type="button" className="flex items-center gap-1.5 text-xs underline underline-offset-4" disabled={busy} onClick={() => input.current?.click()}>
          <ImagePlus size={13} aria-hidden="true" /> {busy ? "Uploading…" : value ? "Replace" : "Upload"}
        </button>
        {value ? (
          <button type="button" className="text-xs text-danger" onClick={() => onChange(null)}>
            Remove
          </button>
        ) : (
          <span className="text-xs text-muted">Generated</span>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Uploaded model, its material zones, and optional fabric texture maps. */
export function ModelFields({
  modelUrl,
  baseCircumference,
  verified,
  zones,
  textures,
  onModel,
  onBaseCircumference,
  onVerified,
  onZones,
  onTextures,
}: {
  modelUrl: string | null;
  baseCircumference: number | null;
  verified: boolean;
  zones: ZoneSettings;
  textures: TextureSettings;
  onModel: (url: string | null) => void;
  onBaseCircumference: (value: number | null) => void;
  onVerified: (value: boolean) => void;
  onZones: (value: ZoneSettings) => void;
  onTextures: (value: TextureSettings) => void;
}) {
  const [parts, setParts] = useState<string[]>([]);
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <p className="text-sm text-muted">
          Without a model, the studio shows the reference model built from the construction settings. Upload a .glb made from the real bonnet (see
          docs/3D-MODELS.md) to replace it.
        </p>
        <ModelUpload
          label="3D model"
          value={modelUrl}
          testId="model-file"
          onChange={(url, found) => {
            onModel(url);
            setParts([...new Set(found ?? [])]);
          }}
        />
        {parts.length > 0 ? (
          <ul className="space-y-1 border border-line p-3 text-xs" data-testid="model-parts">
            {parts.map((part, index) => {
              const zone = zoneForName(part, zones);
              return (
                <li key={`${part}-${index}`} className="flex justify-between gap-3">
                  <span className="truncate">{part}</span>
                  <span className={zone ? "text-success" : "text-muted"}>{zone ? ZONE_LABELS[zone] : "Keeps its own material"}</span>
                </li>
              );
            })}
          </ul>
        ) : null}
        {modelUrl ? (
          <AdminField label="Modelled at head size (cm)" htmlFor="cz-base" hint="Sizes without their own model are fitted from this. Leave blank to show the model as-is for every size.">
            <input
              id="cz-base"
              type="number"
              min={30}
              max={80}
              step={0.5}
              value={baseCircumference ?? ""}
              onChange={(event) => onBaseCircumference(event.target.value === "" ? null : Number(event.target.value))}
              className={`${adminInput} max-w-40`}
            />
          </AdminField>
        ) : null}
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={verified} onChange={(event) => onVerified(event.target.checked)} className="mt-1 size-4 accent-espresso" />
          <span>
            I&apos;ve checked this model against the real bonnet
            <span className="block text-xs text-muted">Until ticked, customers see a “Reference model” label.</span>
          </span>
        </label>
      </div>

      <details className="border border-line p-4">
        <summary className="cursor-pointer text-sm font-medium">Material zones of the uploaded model</summary>
        <p className="mt-2 text-xs text-muted">Mesh or material names containing any of these words are coloured as that zone (comma-separated).</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {ZONE_IDS.map((zone) => (
            <AdminField key={zone} label={ZONE_LABELS[zone]} htmlFor={`zone-${zone}`}>
              <input
                id={`zone-${zone}`}
                value={zones[zone].join(", ")}
                onChange={(event) =>
                  onZones({
                    ...zones,
                    [zone]: event.target.value
                      .split(",")
                      .map((word) => word.trim())
                      .filter(Boolean)
                      .slice(0, 12),
                  })
                }
                className={adminInput}
              />
            </AdminField>
          ))}
          <AdminField label="Name height on the model" htmlFor="zone-embroidery" hint="0 = bottom, 1 = top">
            <input
              id="zone-embroidery"
              type="number"
              min={0}
              max={1}
              step={0.05}
              value={zones.embroideryHeight}
              onChange={(event) => onZones({ ...zones, embroideryHeight: Math.min(1, Math.max(0, Number(event.target.value) || 0)) })}
              className={`${adminInput} max-w-32`}
            />
          </AdminField>
        </div>
      </details>

      <details className="border border-line p-4">
        <summary className="cursor-pointer text-sm font-medium">Fabric texture maps</summary>
        <p className="mt-2 text-xs text-muted">Optional, tileable maps photographed or scanned from the real satin. Without them, generated maps are used.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <MapUpload label="Normal map" value={textures.normalUrl} onChange={(url) => onTextures({ ...textures, normalUrl: url })} />
          <MapUpload label="Roughness map" value={textures.roughnessUrl} onChange={(url) => onTextures({ ...textures, roughnessUrl: url })} />
          <MapUpload label="Ambient occlusion" value={textures.aoUrl} onChange={(url) => onTextures({ ...textures, aoUrl: url })} />
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <AdminField label="Map tile size (cm)" htmlFor="tx-tile">
            <input
              id="tx-tile"
              type="number"
              min={1}
              max={60}
              step={0.5}
              value={textures.tileCm}
              onChange={(event) => onTextures({ ...textures, tileCm: Math.min(60, Math.max(1, Number(event.target.value) || 6)) })}
              className={adminInput}
            />
          </AdminField>
          <AdminField label="Model UV scale (cm per UV unit)" htmlFor="tx-uv" hint="Only for uploaded models; the reference model uses 100.">
            <input
              id="tx-uv"
              type="number"
              min={1}
              max={1000}
              step={1}
              value={textures.uvUnitCm}
              onChange={(event) => onTextures({ ...textures, uvUnitCm: Math.min(1000, Math.max(1, Number(event.target.value) || 100)) })}
              className={adminInput}
            />
          </AdminField>
        </div>
      </details>
    </div>
  );
}
