"use client";

import { Check } from "lucide-react";

import { describeSizeFit, type StudioOption } from "@/lib/customization/options";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

import { OptionTile, StepHeading, Swatch } from "./StudioControls";

function priceNote(pesewas: number): string | null {
  return pesewas > 0 ? `+${formatMoney(pesewas)}` : null;
}

/** CSS preview of a pattern swatch: the satin ground with the print's ink. */
function patternFill(option: StudioOption, satinHex: string): string {
  const ink = option.hex ?? "#1d1715";
  switch (option.pattern?.style) {
    case "dots":
      return `radial-gradient(circle, ${ink} 22%, transparent 24%) 0 0 / 11px 11px, ${satinHex}`;
    case "leopard":
      return `radial-gradient(ellipse at 30% 35%, ${ink} 18%, transparent 21%) 0 0 / 14px 12px, radial-gradient(ellipse at 70% 70%, ${ink} 14%, transparent 17%) 0 0 / 12px 14px, ${satinHex}`;
    case "floral":
      return `radial-gradient(circle at 50% 50%, ${ink} 20%, transparent 22%) 0 0 / 14px 14px, radial-gradient(circle at 50% 50%, ${ink}88 32%, transparent 34%) 7px 7px / 14px 14px, ${satinHex}`;
    case "abstract":
      return `repeating-linear-gradient(125deg, ${satinHex} 0 5px, ${ink} 5px 8px)`;
    case "image":
      return option.pattern.imageUrl ? `center / cover url("${encodeURI(option.pattern.imageUrl)}"), ${satinHex}` : satinHex;
    default:
      return satinHex;
  }
}

export function SizeStep({ index, options, value, onChange }: { index: number; options: StudioOption[]; value: string | undefined; onChange: (code: string) => void }) {
  const chosen = options.find((option) => option.code === value);
  const details = chosen?.size ? [chosen.size.fit, chosen.size.depthCm ? `Crown depth ${chosen.size.depthCm} cm.` : null].filter(Boolean).join(" ") : "";
  return (
    <fieldset id="studio-size" className="scroll-mt-28">
      <legend className="sr-only">Size</legend>
      <StepHeading index={index} title="Size" value={chosen ? chosen.label : "Choose a size"} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
        {options.map((option) => {
          const fit = describeSizeFit(option.size);
          return (
            <OptionTile
              key={option.code}
              name="size"
              value={option.code}
              checked={value === option.code}
              disabled={!option.available}
              label={`${option.label}${fit ? `, ${fit}` : ""}${option.available ? "" : " (sold out)"}`}
              onSelect={onChange}
              className="items-start px-3 py-3 text-left"
            >
              <span className="font-serif text-lg leading-tight">{option.label}</span>
              <span className="mt-1 text-[0.7rem] leading-snug text-muted">{option.available ? (fit ?? "Ask us for measurements") : "Sold out"}</span>
              {priceNote(option.pricePesewas) ? <span className="mt-1 text-[0.7rem] text-gold-deep">{priceNote(option.pricePesewas)}</span> : null}
            </OptionTile>
          );
        })}
      </div>
      {details ? (
        <p className="mt-3 text-xs leading-relaxed text-muted" data-testid="size-fit">
          {details}
        </p>
      ) : null}
      <p className="mt-2 text-xs text-muted">Measure around your head just above the ears, over your hair as you&apos;ll wear it.</p>
    </fieldset>
  );
}

interface SwatchStepProps {
  index: number;
  options: StudioOption[];
  value: string | undefined;
  satinHex: string;
  onChange: (code: string | undefined) => void;
}

function swatchLabel(option: StudioOption): string {
  const price = priceNote(option.pricePesewas);
  return `${option.label}${price ? ` (${price})` : ""}${option.available ? "" : " — sold out"}`;
}

export function PatternStep({ index, options, value, satinHex, onChange }: SwatchStepProps) {
  const chosen = options.find((option) => option.code === value);
  const price = chosen ? priceNote(chosen.pricePesewas) : null;
  return (
    <fieldset>
      <legend className="sr-only">Pattern</legend>
      <StepHeading index={index} title="Pattern" value={chosen ? `${chosen.label}${price ? ` · ${price}` : ""}` : "Plain satin"} />
      <div className="flex flex-wrap gap-2.5">
        <Swatch name="pattern" value="" checked={!value} label="Plain satin" fill={satinHex} onSelect={() => onChange(undefined)} />
        {options.map((option) => (
          <Swatch
            key={option.code}
            name="pattern"
            value={option.code}
            checked={value === option.code}
            disabled={!option.available}
            label={swatchLabel(option)}
            fill={patternFill(option, satinHex)}
            onSelect={onChange}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function LiningStep({ index, options, value, satinHex, onChange }: SwatchStepProps) {
  const chosen = options.find((option) => option.code === value);
  return (
    <fieldset>
      <legend className="sr-only">Lining</legend>
      <StepHeading index={index} title="Lining" value={chosen ? chosen.label : "Matches the satin"} />
      <div className="flex flex-wrap gap-2.5">
        <Swatch name="lining" value="" checked={!value} label="Matches the satin" fill={satinHex} onSelect={() => onChange(undefined)} />
        {options.map((option) => (
          <Swatch
            key={option.code}
            name="lining"
            value={option.code}
            checked={value === option.code}
            disabled={!option.available}
            label={swatchLabel(option)}
            fill={option.hex ?? satinHex}
            onSelect={onChange}
          />
        ))}
      </div>
      <p className="mt-3 text-xs text-muted">Choose the Inside view to see the lining.</p>
    </fieldset>
  );
}

export function ExtrasStep({ index, options, value, onChange }: { index: number; options: StudioOption[]; value: string[]; onChange: (codes: string[]) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Extras</legend>
      <StepHeading index={index} title="Extras" value={value.length ? `${value.length} added` : "Optional"} />
      <div className="space-y-2.5">
        {options.map((option) => {
          const checked = value.includes(option.code);
          return (
            <label
              key={option.code}
              className={cn(
                "flex cursor-pointer items-center gap-4 border px-4 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-espresso",
                checked ? "border-espresso bg-cream" : "border-line hover:border-espresso/40",
                !option.available && "cursor-not-allowed opacity-50",
              )}
            >
              <input
                type="checkbox"
                name="extras"
                value={option.code}
                className="sr-only"
                checked={checked}
                disabled={!option.available}
                onChange={() => onChange(checked ? value.filter((code) => code !== option.code) : [...value, option.code])}
              />
              <span aria-hidden="true" className={cn("flex size-5 shrink-0 items-center justify-center border", checked ? "border-espresso bg-espresso text-cream" : "border-espresso/30")}>
                {checked ? <Check size={13} /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm">{option.label}</span>
                {option.description ? <span className="block text-xs text-muted">{option.description}</span> : null}
              </span>
              <span className="shrink-0 text-sm tabular-nums text-muted">{option.available ? (priceNote(option.pricePesewas) ?? "Included") : "Sold out"}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
