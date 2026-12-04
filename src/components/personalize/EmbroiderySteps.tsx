"use client";

import {
  BAND_COLOURS,
  LETTERING_FONTS,
  MOTIFS,
  NAME_MAX_LENGTH,
  THREAD_COLOURS,
  type BandColourId,
  type LetteringFontId,
  type MotifId,
  type ThreadColourId,
} from "@/lib/personalization/options";
import { cn } from "@/lib/utils";

import { LETTERING_STYLES } from "./fonts";
import { MotifShape } from "./motifs";
import { OptionTile, StepHeading, Swatch } from "./StudioControls";

function threadSwatch(hex: string, metallic: boolean): string {
  return metallic ? `linear-gradient(145deg, #ffffffcc 0%, ${hex} 38%, ${hex} 62%, #00000040 100%)` : hex;
}

export function NameStep({
  index,
  name,
  error,
  onChange,
  onBlur,
}: {
  index: number;
  name: string;
  error: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  return (
    <div>
      <StepHeading index={index} title="Your name" value={`${name.trim().length}/${NAME_MAX_LENGTH}`} />
      <input
        id="studio-name"
        value={name}
        maxLength={NAME_MAX_LENGTH + 4}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        placeholder="Type a name"
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        aria-label="Name for your bonnet"
        aria-invalid={Boolean(error)}
        aria-describedby="studio-name-help"
        data-testid="studio-name"
        className="h-16 w-full scroll-mt-28 border-b border-espresso/30 bg-transparent font-serif text-3xl font-light outline-none transition-colors placeholder:text-taupe/60 focus:border-espresso aria-invalid:border-danger"
      />
      <p id="studio-name-help" className={cn("mt-2 text-xs", error ? "text-danger" : "text-muted")} role={error ? "alert" : undefined}>
        {error ?? "Up to 12 characters — a name, nickname or initials. It's embroidered by hand."}
      </p>
    </div>
  );
}

export function LetteringStep({ index, font, sampleName, onChange }: { index: number; font: LetteringFontId; sampleName: string; onChange: (font: LetteringFontId) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Lettering style</legend>
      <StepHeading index={index} title="Lettering" value={LETTERING_FONTS.find((entry) => entry.id === font)?.label} />
      <div className="grid grid-cols-2 gap-3">
        {LETTERING_FONTS.map((entry) => {
          const style = LETTERING_STYLES[entry.id];
          return (
            <OptionTile key={entry.id} name="font" value={entry.id} checked={font === entry.id} label={`${entry.label} lettering`} onSelect={(value) => onChange(value as LetteringFontId)}>
              <span
                className="block w-full truncate leading-tight text-espresso"
                style={{
                  fontFamily: style.fontFamily,
                  fontWeight: style.fontWeight,
                  letterSpacing: style.letterSpacing,
                  fontSize: style.uppercase ? "1.05rem" : "1.7rem",
                  textTransform: style.uppercase ? "uppercase" : "none",
                }}
              >
                {sampleName}
              </span>
              <span className="mt-1.5 text-[0.68rem] uppercase tracking-[0.16em] text-muted">{entry.label}</span>
            </OptionTile>
          );
        })}
      </div>
    </fieldset>
  );
}

export function ThreadStep({ index, thread, onChange }: { index: number; thread: ThreadColourId; onChange: (thread: ThreadColourId) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Lettering colour</legend>
      <StepHeading index={index} title="Lettering colour" value={THREAD_COLOURS.find((entry) => entry.id === thread)?.label} />
      <div className="flex flex-wrap gap-2.5">
        {THREAD_COLOURS.map((entry) => (
          <Swatch
            key={entry.id}
            name="thread"
            value={entry.id}
            checked={thread === entry.id}
            label={entry.label}
            fill={threadSwatch(entry.hex, entry.metallic)}
            onSelect={(value) => onChange(value as ThreadColourId)}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function BandStep({ index, band, satinHex, onChange }: { index: number; band: BandColourId; satinHex: string; onChange: (band: BandColourId) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Band colour</legend>
      <StepHeading index={index} title="Band" value={BAND_COLOURS.find((entry) => entry.id === band)?.label} />
      <div className="flex flex-wrap gap-2.5">
        {BAND_COLOURS.map((entry) => (
          <Swatch
            key={entry.id}
            name="band"
            value={entry.id}
            checked={band === entry.id}
            label={entry.label}
            fill={entry.hex ?? `linear-gradient(135deg, ${satinHex} 50%, #00000055 50%)`}
            onSelect={(value) => onChange(value as BandColourId)}
          />
        ))}
      </div>
    </fieldset>
  );
}

export function MotifStep({ index, motif, onChange }: { index: number; motif: MotifId; onChange: (motif: MotifId) => void }) {
  return (
    <fieldset>
      <legend className="sr-only">Motif</legend>
      <StepHeading index={index} title="A little motif" value={MOTIFS.find((entry) => entry.id === motif)?.label} />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6">
        {MOTIFS.map((entry) => (
          <OptionTile key={entry.id} name="motif" value={entry.id} checked={motif === entry.id} label={entry.label} onSelect={(value) => onChange(value as MotifId)} className="py-3">
            <svg viewBox="0 0 100 100" aria-hidden="true" className="size-7">
              {entry.id === "none" ? (
                <path d="M20 80 L80 20" stroke="currentColor" strokeWidth="5" strokeLinecap="round" className="text-taupe" />
              ) : (
                <MotifShape motif={entry.id} fill="#261C18" detail="#F8F5F0" />
              )}
            </svg>
            <span className="mt-1.5 text-[0.62rem] uppercase tracking-[0.14em] text-muted">{entry.id === "none" ? "None" : entry.label}</span>
          </OptionTile>
        ))}
      </div>
    </fieldset>
  );
}
