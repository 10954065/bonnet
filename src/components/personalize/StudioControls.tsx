"use client";

import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Numbered step heading: "01 — Your name" with the current choice on the right. */
export function StepHeading({ index, title, value }: { index: number; title: string; value?: string }) {
  return (
    <div className="mb-4 flex items-baseline justify-between gap-4">
      <h2 className="flex items-baseline gap-3">
        <span className="font-serif text-sm italic text-gold-deep">{String(index).padStart(2, "0")}</span>
        <span className="eyebrow text-espresso">{title}</span>
      </h2>
      {value ? <span className="truncate text-sm text-muted">{value}</span> : null}
    </div>
  );
}

/** A circular colour swatch in a radio group. */
export function Swatch({
  name,
  value,
  checked,
  label,
  fill,
  disabled,
  onSelect,
}: {
  name: string;
  value: string;
  checked: boolean;
  label: string;
  /** Any CSS background (colour or gradient). */
  fill: string;
  disabled?: boolean;
  onSelect: (value: string) => void;
}) {
  return (
    <label
      title={label}
      className={cn(
        "relative flex size-11 cursor-pointer items-center justify-center rounded-full transition-transform duration-300 ease-out",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-espresso",
        checked ? "scale-100" : "scale-[0.92] hover:scale-100",
        disabled && "cursor-not-allowed opacity-45",
      )}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onSelect(value)}
        className="sr-only"
        aria-label={label}
      />
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 rounded-full ring-1 transition-all duration-300",
          checked ? "ring-espresso ring-offset-[3px] ring-offset-ivory" : "ring-espresso/15",
        )}
      />
      <span aria-hidden="true" className="size-full rounded-full shadow-[inset_0_-6px_10px_rgba(0,0,0,0.12),inset_0_4px_8px_rgba(255,255,255,0.35)]" style={{ background: fill }} />
      {disabled ? <span aria-hidden="true" className="absolute h-px w-[120%] rotate-45 bg-espresso/60" /> : null}
    </label>
  );
}

/** A rectangular option tile (fonts, motifs, bonnets) in a radio group. */
export function OptionTile({
  name,
  value,
  checked,
  label,
  onSelect,
  children,
  className,
  disabled,
}: {
  name: string;
  value: string;
  checked: boolean;
  label: string;
  onSelect: (value: string) => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={cn(
        "group relative flex cursor-pointer flex-col items-center justify-center border bg-ivory px-3 py-4 text-center transition-all duration-300",
        "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-espresso",
        checked ? "border-espresso bg-cream shadow-[0_10px_30px_-18px_rgba(38,28,24,0.45)]" : "border-line hover:border-espresso/40",
        disabled && "cursor-not-allowed opacity-50 hover:border-line",
        className,
      )}
    >
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={() => onSelect(value)} className="sr-only" aria-label={label} />
      {children}
      {checked ? <span aria-hidden="true" className="absolute right-2 top-2 size-1.5 rounded-full bg-gold" /> : null}
    </label>
  );
}
