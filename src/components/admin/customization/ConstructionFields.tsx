"use client";

import { AdminField, adminInput } from "@/components/admin/ui";
import { CONSTRUCTION_STYLES, FABRICS, type Construction } from "@/lib/customization/construction";
import { cn } from "@/lib/utils";

function RangeField({
  id,
  label,
  hint,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <AdminField label={label} htmlFor={id} hint={hint}>
      <div className="flex items-center gap-3">
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => onChange(Number(event.target.value))}
          className="h-11 min-w-0 flex-1 accent-espresso"
        />
        <input
          type="number"
          aria-label={`${label} value`}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(event) => {
            const next = Number(event.target.value);
            if (Number.isFinite(next)) onChange(Math.min(max, Math.max(min, next)));
          }}
          className={cn(adminInput, "w-24 shrink-0 tabular-nums")}
        />
      </div>
    </AdminField>
  );
}

/** How the bonnet is sewn — drives the reference model when no GLB is uploaded. */
export function ConstructionFields({ value, onChange }: { value: Construction; onChange: (next: Construction) => void }) {
  const set = <K extends keyof Construction>(key: K, next: Construction[K]) => onChange({ ...value, [key]: next });
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <AdminField label="Construction" htmlFor="cz-style" hint={CONSTRUCTION_STYLES.find((entry) => entry.id === value.style)?.description}>
          <select id="cz-style" value={value.style} onChange={(event) => set("style", event.target.value as Construction["style"])} className={adminInput}>
            {CONSTRUCTION_STYLES.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </AdminField>
        <AdminField label="Fabric" htmlFor="cz-fabric" hint={FABRICS.find((entry) => entry.id === value.fabric)?.description}>
          <select id="cz-fabric" value={value.fabric} onChange={(event) => set("fabric", event.target.value as Construction["fabric"])} className={adminInput}>
            {FABRICS.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.label}
              </option>
            ))}
          </select>
        </AdminField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <RangeField id="cz-volume" label="Crown fullness" hint="Widest point ÷ opening width" value={value.crownVolume} min={1.1} max={1.9} step={0.01} onChange={(next) => set("crownVolume", next)} />
        <RangeField id="cz-height" label="Crown height" hint="Height ÷ opening radius" value={value.crownHeight} min={0.8} max={1.8} step={0.01} onChange={(next) => set("crownHeight", next)} />
        <RangeField id="cz-gathers" label="Number of gathers" value={value.gatherCount} min={24} max={96} step={1} onChange={(next) => set("gatherCount", Math.round(next))} />
        <RangeField id="cz-depth" label="Deepest gather (cm)" value={value.gatherDepthCm} min={0.2} max={2.5} step={0.05} onChange={(next) => set("gatherDepthCm", next)} />
        <RangeField id="cz-drop" label="Back drop" hint="How much lower the back sits than the front" value={value.backDrop} min={0} max={0.45} step={0.01} onChange={(next) => set("backDrop", next)} />
        {value.style === "BANDED" ? (
          <RangeField id="cz-band" label="Band height (cm)" value={value.bandHeightCm} min={2} max={10} step={0.1} onChange={(next) => set("bandHeightCm", next)} />
        ) : (
          <>
            <RangeField id="cz-ruffle" label="Frill width (cm)" value={value.ruffleWidthCm} min={2} max={10} step={0.1} onChange={(next) => set("ruffleWidthCm", next)} />
            <RangeField id="cz-fullness" label="Frill fullness" value={value.ruffleFullness} min={1.1} max={3} step={0.05} onChange={(next) => set("ruffleFullness", next)} />
          </>
        )}
        <RangeField id="cz-seed" label="Crease variation" hint="Changes the natural creasing only" value={value.seed} min={1} max={9999} step={1} onChange={(next) => set("seed", Math.round(next))} />
      </div>
    </div>
  );
}
