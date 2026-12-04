"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";

import { adminButtonGhost, adminInput } from "@/components/admin/ui";
import { uploadImage } from "@/lib/admin/upload-actions";
import { PATTERN_STYLES, type OptionKind } from "@/lib/customization/options";
import { slugify } from "@/lib/utils";

import { ModelUpload } from "./ModelFields";
import type { EditorOption } from "./types";

const SECTIONS: { kind: OptionKind; title: string; hint: string; addLabel: string }[] = [
  { kind: "SIZE", title: "Sizes", hint: "Use your own measurements. Customers must choose a size when any are listed.", addLabel: "Add a size" },
  { kind: "PATTERN", title: "Patterns", hint: "Printed on the outer satin and the band when it matches. Plain satin is always offered.", addLabel: "Add a pattern" },
  { kind: "LINING", title: "Linings", hint: "Shown in the Inside view. “Matches the satin” is always offered.", addLabel: "Add a lining" },
  { kind: "EXTRA", title: "Extras", hint: "Optional add-ons such as a scrunchie or gift box.", addLabel: "Add an extra" },
];

let counter = 0;
function newKey() {
  counter += 1;
  return `new-${Date.now().toString(36)}-${counter}`;
}

const numberOrNull = (value: string) => (value.trim() === "" ? null : Number(value));
const cell = `${adminInput} h-10`;

function PrintUpload({ value, onChange }: { value: string | null; onChange: (url: string | null) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-2 text-xs">
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={async (event) => {
          const file = event.target.files?.[0];
          if (!file) return;
          setState("Uploading…");
          const form = new FormData();
          form.set("file", file);
          const result = await uploadImage(form).catch(() => ({ ok: false as const, error: "Upload failed." }));
          setState(result.ok ? null : result.error);
          if (result.ok) onChange(result.url);
          event.target.value = "";
        }}
      />
      <button type="button" className="underline underline-offset-4" onClick={() => input.current?.click()}>
        {value ? "Replace print" : "Upload tileable print"}
      </button>
      {state ? <span className="text-danger">{state}</span> : null}
    </span>
  );
}

function KindFields({ option, update }: { option: EditorOption; update: (patch: Partial<EditorOption>) => void }) {
  const data = option.data;
  const setData = (patch: Record<string, unknown>) => update({ data: { ...data, ...patch } });
  if (option.kind === "SIZE") {
    return (
      <div className="grid gap-2 sm:grid-cols-4">
        <input aria-label="Smallest head (cm)" placeholder="Head from (cm)" type="number" step={0.5} value={(data.headMinCm as number | null) ?? ""} onChange={(e) => setData({ headMinCm: numberOrNull(e.target.value) })} className={cell} />
        <input aria-label="Largest head (cm)" placeholder="Head to (cm)" type="number" step={0.5} value={(data.headMaxCm as number | null) ?? ""} onChange={(e) => setData({ headMaxCm: numberOrNull(e.target.value) })} className={cell} />
        <input aria-label="Crown depth (cm)" placeholder="Crown depth (cm)" type="number" step={0.5} value={(data.depthCm as number | null) ?? ""} onChange={(e) => setData({ depthCm: numberOrNull(e.target.value) })} className={cell} />
        <input aria-label="Fit note" placeholder="Fit note (optional)" value={(data.fit as string | null) ?? ""} onChange={(e) => setData({ fit: e.target.value || null })} className={cell} />
        <div className="sm:col-span-4">
          <ModelUpload label="model for this size" value={(data.modelUrl as string | null) ?? null} onChange={(url) => setData({ modelUrl: url })} />
        </div>
      </div>
    );
  }
  if (option.kind === "PATTERN") {
    return (
      <div className="grid items-center gap-2 sm:grid-cols-4">
        <select aria-label="Pattern style" value={(data.style as string) ?? "dots"} onChange={(e) => setData({ style: e.target.value })} className={cell}>
          {PATTERN_STYLES.map((style) => (
            <option key={style.id} value={style.id}>
              {style.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs text-muted">
          Ink
          <input type="color" aria-label="Pattern ink colour" value={option.hex ?? "#1d1715"} onChange={(e) => update({ hex: e.target.value })} className="h-10 w-14 border border-line" />
        </label>
        <input aria-label="Repeat size (cm)" placeholder="Repeat (cm)" type="number" min={1} max={40} step={0.5} value={(data.scaleCm as number) ?? 8} onChange={(e) => setData({ scaleCm: Number(e.target.value) || 8 })} className={cell} />
        {data.style === "image" ? <PrintUpload value={(data.imageUrl as string | null) ?? null} onChange={(url) => setData({ imageUrl: url })} /> : <span />}
      </div>
    );
  }
  if (option.kind === "LINING") {
    return (
      <label className="flex items-center gap-2 text-xs text-muted">
        Colour
        <input type="color" aria-label="Lining colour" value={option.hex ?? "#efe7da"} onChange={(e) => update({ hex: e.target.value })} className="h-10 w-14 border border-line" />
      </label>
    );
  }
  return <input aria-label="Description" placeholder="Short description (optional)" value={option.description} onChange={(e) => update({ description: e.target.value })} className={cell} />;
}

/** Sizes, patterns, linings and extras with their prices. */
export function OptionsEditor({ options, onChange }: { options: EditorOption[]; onChange: (next: EditorOption[]) => void }) {
  const update = (key: string, patch: Partial<EditorOption>) => onChange(options.map((option) => (option.key === key ? { ...option, ...patch } : option)));
  const remove = (key: string) => onChange(options.filter((option) => option.key !== key));
  const move = (kind: OptionKind, key: string, delta: number) => {
    const ofKind = options.filter((option) => option.kind === kind);
    const index = ofKind.findIndex((option) => option.key === key);
    const target = index + delta;
    if (target < 0 || target >= ofKind.length) return;
    const reordered = [...ofKind];
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    onChange([...options.filter((option) => option.kind !== kind), ...reordered]);
  };
  const add = (kind: OptionKind) =>
    onChange([
      ...options,
      {
        key: newKey(),
        kind,
        code: "",
        label: "",
        description: "",
        price: 0,
        hex: kind === "LINING" ? "#efe7da" : kind === "PATTERN" ? "#1d1715" : null,
        isAvailable: true,
        data: kind === "PATTERN" ? { style: "dots", scaleCm: 8 } : {},
      },
    ]);

  return (
    <div className="space-y-8">
      {SECTIONS.map((section) => {
        const rows = options.filter((option) => option.kind === section.kind);
        return (
          <section key={section.kind} data-testid={`options-${section.kind.toLowerCase()}`}>
            <h3 className="font-serif text-xl">{section.title}</h3>
            <p className="mt-1 text-xs text-muted">{section.hint}</p>
            <ul className="mt-3 space-y-3">
              {rows.map((option, index) => (
                <li key={option.key} className="space-y-2 border border-line bg-white/60 p-3">
                  <div className="grid gap-2 sm:grid-cols-[1.4fr_1fr_0.8fr_auto]">
                    <input
                      aria-label={`${section.title} name`}
                      placeholder="Name shown to customers"
                      value={option.label}
                      onChange={(e) => update(option.key, { label: e.target.value, ...(option.key.startsWith("new-") ? { code: slugify(e.target.value).slice(0, 40) } : {}) })}
                      className={cell}
                    />
                    <input aria-label="Code" placeholder="code" value={option.code} onChange={(e) => update(option.key, { code: e.target.value.toLowerCase() })} className={`${cell} font-mono text-xs`} title="Stored on orders — avoid changing once used" />
                    <input aria-label="Extra price (GH₵)" placeholder="+ GH₵" type="number" min={0} step={0.5} value={option.price} onChange={(e) => update(option.key, { price: Math.max(0, Number(e.target.value) || 0) })} className={cell} />
                    <div className="flex items-center gap-1">
                      <label className="mr-2 flex items-center gap-1.5 text-xs">
                        <input type="checkbox" checked={option.isAvailable} onChange={(e) => update(option.key, { isAvailable: e.target.checked })} className="accent-espresso" />
                        Available
                      </label>
                      <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => move(section.kind, option.key, -1)} className="flex size-8 items-center justify-center border border-line disabled:opacity-30">
                        <ArrowUp size={13} aria-hidden="true" />
                      </button>
                      <button type="button" aria-label="Move down" disabled={index === rows.length - 1} onClick={() => move(section.kind, option.key, 1)} className="flex size-8 items-center justify-center border border-line disabled:opacity-30">
                        <ArrowDown size={13} aria-hidden="true" />
                      </button>
                      <button type="button" aria-label={`Remove ${option.label || "option"}`} onClick={() => remove(option.key)} className="flex size-8 items-center justify-center border border-line text-danger">
                        <Trash2 size={13} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <KindFields option={option} update={(patch) => update(option.key, patch)} />
                </li>
              ))}
            </ul>
            <button type="button" className={`${adminButtonGhost} mt-3`} onClick={() => add(section.kind)}>
              <Plus size={14} aria-hidden="true" /> {section.addLabel}
            </button>
          </section>
        );
      })}
    </div>
  );
}
