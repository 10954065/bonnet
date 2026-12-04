"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import { ImageManager } from "@/components/admin/ImageManager";
import { AdminField, FormNotice, adminButton, adminButtonGhost, adminInput, adminTextarea } from "@/components/admin/ui";
import { IDLE } from "@/lib/admin/form";
import { saveSection } from "@/lib/admin/content-actions";

/**
 * Schema-driven editor for a homepage section's JSON content. It renders a
 * form from the shape of the content itself; the server re-validates every
 * save against the section's Zod schema.
 */

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const LONG_TEXT = /body|intro|subheading|paragraph|quote|consent|description|message/i;
const ENUMS: Record<string, { value: string; label: string }[]> = {
  source: [
    { value: "bestsellers", label: "Best sellers" },
    { value: "featured", label: "Featured products" },
    { value: "newest", label: "Newest arrivals" },
  ],
};
const HINTS: Record<string, string> = {
  focalPoint: "Which part of the image stays in view: horizontal% vertical%, e.g. 60% 30%.",
  mobileFocalPoint: "Same, for phones.",
  collectionSlugs: "Collection web addresses (e.g. satin-bonnets), in display order.",
  href: "A page path like /shop, or a full https:// link.",
  exampleNames: "Names the homepage preview cycles through (up to 12 characters each).",
};
const EMPTY_CTA: JsonObject = { label: "", href: "" };

function humanize(key: string): string {
  const words = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1).replace(/\bcta\b/, "button").replace(/\bhref\b/, "link");
}

function isObject(value: Json): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** An empty copy of a value's shape — used when adding a new item to a list. */
function blankLike(value: Json): Json {
  if (typeof value === "string") return "";
  if (typeof value === "number") return 0;
  if (typeof value === "boolean") return false;
  if (Array.isArray(value)) return [];
  if (isObject(value)) return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, blankLike(entry)]));
  return null;
}

function isImage(value: Json): value is { src: string; alt: string } & JsonObject {
  return isObject(value) && typeof value.src === "string" && typeof value.alt === "string";
}

function Field({ name, value, onChange, path, parent }: { name: string; value: Json; onChange: (value: Json) => void; path: string; parent?: JsonObject }) {
  const id = `field-${path}`;
  const label = humanize(name);

  // Images (uploaded or linked) — rendered with the image manager.
  if (isImage(value)) {
    return (
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">{label}</legend>
        <ImageManager
          images={value.src ? [{ url: value.src, alt: value.alt }] : []}
          onChange={(images) => onChange({ ...value, src: images[0]?.url ?? "", alt: images[0]?.alt ?? value.alt })}
          defaultAlt={value.alt}
          max={1}
        />
        {Object.keys(value)
          .filter((key) => key !== "src" && key !== "alt")
          .map((key) => (
            <Field key={key} name={key} value={value[key]} parent={value} path={`${path}.${key}`} onChange={(next) => onChange({ ...value, [key]: next })} />
          ))}
      </fieldset>
    );
  }

  // Optional buttons (null = no button).
  if (value === null && (name === "secondaryCta" || name === "cta")) {
    return (
      <button type="button" onClick={() => onChange({ ...EMPTY_CTA })} className="inline-flex items-center gap-2 text-sm hover:text-gold-deep">
        <Plus size={14} aria-hidden="true" /> Add {label.toLowerCase()}
      </button>
    );
  }

  if (isObject(value)) {
    const removable = name === "secondaryCta" || name === "cta";
    return (
      <fieldset className="space-y-4 border border-line p-4">
        <legend className="px-1 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">{label}</legend>
        {Object.entries(value).map(([key, entry]) => (
          <Field key={key} name={key} value={entry} parent={value} path={`${path}.${key}`} onChange={(next) => onChange({ ...value, [key]: next })} />
        ))}
        {removable ? (
          <button type="button" onClick={() => onChange(null)} className="text-xs text-danger hover:underline">
            Remove {label.toLowerCase()}
          </button>
        ) : null}
      </fieldset>
    );
  }

  if (Array.isArray(value)) {
    const template = value[0] ?? "";
    const move = (index: number, delta: number) => {
      const target = index + delta;
      if (target < 0 || target >= value.length) return;
      const next = [...value];
      [next[index], next[target]] = [next[target], next[index]];
      onChange(next);
    };
    return (
      <fieldset className="space-y-3">
        <legend className="mb-1.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">{label}</legend>
        {HINTS[name] ? <p className="-mt-1 text-xs text-muted">{HINTS[name]}</p> : null}
        {value.map((entry, index) => (
          <div key={index} className="flex gap-2">
            <div className="min-w-0 flex-1">
              <Field name={`${label} ${index + 1}`} value={entry} path={`${path}.${index}`} onChange={(next) => onChange(value.map((item, i) => (i === index ? next : item)))} />
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="Move up" className="flex size-8 items-center justify-center border border-line disabled:opacity-30">
                <ArrowUp size={13} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === value.length - 1} aria-label="Move down" className="flex size-8 items-center justify-center border border-line disabled:opacity-30">
                <ArrowDown size={13} aria-hidden="true" />
              </button>
              <button type="button" onClick={() => onChange(value.filter((_, i) => i !== index))} aria-label="Remove" className="flex size-8 items-center justify-center border border-line text-danger">
                <Trash2 size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        ))}
        <button type="button" onClick={() => onChange([...value, blankLike(template)])} className="inline-flex items-center gap-2 text-sm hover:text-gold-deep">
          <Plus size={14} aria-hidden="true" /> Add
        </button>
      </fieldset>
    );
  }

  if (typeof value === "number") {
    return (
      <AdminField label={label} htmlFor={id}>
        <input id={id} type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} className={`${adminInput} w-32`} />
      </AdminField>
    );
  }

  if (typeof value === "boolean") {
    return (
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" checked={value} onChange={(event) => onChange(event.target.checked)} className="size-4 accent-espresso" /> {label}
      </label>
    );
  }

  if (ENUMS[name]) {
    return (
      <AdminField label={label} htmlFor={id}>
        <select id={id} value={String(value ?? "")} onChange={(event) => onChange(event.target.value)} className={adminInput}>
          {ENUMS[name].map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </AdminField>
    );
  }

  // Optional links: empty means "none".
  const nullableLink = name === "url" || (name === "href" && !(parent && "label" in parent));
  const text = typeof value === "string" ? value : "";
  const update = (next: string) => onChange(nullableLink && next.trim() === "" ? null : next);
  const long = LONG_TEXT.test(name) || text.length > 90;
  return (
    <AdminField label={label} htmlFor={id} hint={HINTS[name] ?? (nullableLink ? "Optional." : undefined)}>
      {long ? (
        <textarea id={id} value={text} onChange={(event) => update(event.target.value)} className={`${adminTextarea} min-h-20`} />
      ) : (
        <input id={id} value={text} onChange={(event) => update(event.target.value)} className={adminInput} />
      )}
    </AdminField>
  );
}

export function ContentEditor({
  sectionKey,
  content,
  defaults,
  isEnabled,
  sortOrder,
  showPlacement,
}: {
  sectionKey: string;
  content: JsonObject;
  defaults: JsonObject;
  isEnabled: boolean;
  sortOrder: number;
  showPlacement: boolean;
}) {
  const [value, setValue] = useState<JsonObject>(content);
  const [state, action, pending] = useActionState(saveSection, IDLE);
  const issues = state.status === "error" ? Object.entries(state.fieldErrors ?? {}) : [];

  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="key" value={sectionKey} />
      <input type="hidden" name="content" value={JSON.stringify(value)} />
      <FormNotice state={state} />
      {issues.length > 0 ? (
        <ul className="list-inside list-disc text-sm text-danger">
          {issues.map(([path, message]) => (
            <li key={path}>
              {path.split(".").map(humanize).join(" › ")}: {message}
            </li>
          ))}
        </ul>
      ) : null}

      {showPlacement ? (
        <div className="flex flex-wrap items-end gap-6 border-b border-line pb-5">
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="isEnabled" defaultChecked={isEnabled} className="size-4 accent-espresso" /> Show on the homepage
          </label>
          <AdminField label="Position" htmlFor={`${sectionKey}-sort`} hint="Lower numbers appear first.">
            <input id={`${sectionKey}-sort`} name="sortOrder" defaultValue={String(sortOrder)} inputMode="numeric" className={`${adminInput} w-24`} />
          </AdminField>
        </div>
      ) : (
        <>
          <input type="hidden" name="isEnabled" value="on" />
          <input type="hidden" name="sortOrder" value={String(sortOrder)} />
        </>
      )}

      {Object.entries(value).map(([key, entry]) => (
        <Field key={key} name={key} value={entry} parent={value} path={key} onChange={(next) => setValue((current) => ({ ...current, [key]: next }))} />
      ))}

      <div className="flex flex-wrap gap-3 border-t border-line pt-5">
        <button type="submit" className={adminButton} disabled={pending}>
          {pending ? "Saving…" : "Save & publish"}
        </button>
        <button
          type="button"
          className={adminButtonGhost}
          onClick={() => {
            if (window.confirm("Replace this section with the original copy? You still need to save.")) setValue(defaults);
          }}
        >
          Restore original copy
        </button>
      </div>
    </form>
  );
}
