"use client";

import { useEffect, useId, useRef, useState } from "react";

import {
  BAND_COLOURS,
  DEFAULT_PERSONALIZATION,
  THREAD_COLOURS,
  type BandColourId,
  type LetteringFontId,
  type MotifId,
  type ThreadColourId,
} from "@/lib/personalization/options";
import { cn } from "@/lib/utils";

import { LETTERING_STYLES, letteringFontVariables } from "./fonts";
import { MotifShape } from "./motifs";

/**
 * Live illustration of a personalised bonnet: a gathered satin crown, a ruffle
 * and a textured band carrying the name — drawn in SVG so every colour, font
 * and motif choice renders instantly, offline, at any size.
 */

export interface BonnetDesign {
  satinHex: string | null;
  name: string;
  font?: LetteringFontId;
  thread?: ThreadColourId;
  band?: BandColourId;
  motif?: MotifId;
}

const FALLBACK_SATIN = "#C9A9A6";
const CENTER_X = 320;
const TEXT_Y = 414;
const MAX_TEXT_WIDTH = 350;
const MOTIF_SIZE = 64;
const MOTIF_GAP = 14;
/** Rough glyph width (em) per face — used until the real width can be measured. */
const WIDTH_ESTIMATE: Record<LetteringFontId, number> = { signature: 0.42, brush: 0.52, classic: 0.82, modern: 0.95 };

// ─── Colour helpers ──────────────────────────────────────────────────────────

function parseHex(hex: string | null | undefined): [number, number, number] {
  const value = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(hex ?? "")?.[1];
  if (!value) return parseHex(FALLBACK_SATIN);
  const full = value.length === 3 ? [...value].map((c) => c + c).join("") : value;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mix(hex: string, target: number, amount: number): string {
  const channels = parseHex(hex).map((c) => Math.round(c + (target - c) * amount));
  return `#${channels.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
}

const lighten = (hex: string, amount: number) => mix(hex, 255, amount);
const darken = (hex: string, amount: number) => mix(hex, 0, amount);

function luminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// ─── Fixed geometry ──────────────────────────────────────────────────────────

/** How far the band's top edge bows downward at x (it is a cylinder seen from slightly above). */
function bow(x: number): number {
  const t = (x - CENTER_X) / 216;
  return Math.max(0, 8 * (1 - t * t));
}

const CROWN_PATH = "M 104 340 C 66 252, 104 122, 214 88 C 268 70, 372 70, 426 88 C 536 122, 574 252, 536 340 Z";
const BAND_PATH = "M 112 336 Q 320 352 528 336 L 522 454 Q 320 486 118 454 Z";
const BAND_STITCH = "M 128 440 Q 320 470 512 440";

/** Gathers in the satin, radiating from the crown into the band — deliberately irregular, like real ruching. */
const JITTER = [7, -5, 11, -9, 3, -12, 0, 10, -6, 8, -11, 4, -3];
const FOLDS = Array.from({ length: 13 }, (_, index) => {
  const i = index - 6;
  const j = JITTER[index];
  const top = { x: CENTER_X + i * 23 + j * 0.6, y: 100 + i * i * 3.4 };
  const control = { x: CENTER_X + i * 46 + j, y: 196 + (index % 3) * 14 };
  const bottom = { x: CENTER_X + i * 38 - j * 0.4, y: 322 };
  return {
    d: `M ${top.x.toFixed(1)} ${top.y.toFixed(1)} Q ${control.x.toFixed(1)} ${control.y} ${bottom.x.toFixed(1)} ${bottom.y}`,
    shadow: 9 + (index % 4) * 3,
    shine: 3 + (index % 3) * 2,
    deep: index % 2 === 0,
  };
});

const RUFFLE_LEFT = 78;
const RUFFLE_RIGHT = 562;
const RUFFLE_LOBES = 12;
const RUFFLE_TOP = 298;
const RUFFLE_BASE = 338;
const RUFFLE_STEP = (RUFFLE_RIGHT - RUFFLE_LEFT) / RUFFLE_LOBES;

const RUFFLE = (() => {
  const lobes = Array.from({ length: RUFFLE_LOBES }, (_, k) => {
    const x0 = RUFFLE_LEFT + k * RUFFLE_STEP;
    const x1 = x0 + RUFFLE_STEP;
    const cx = (x0 + x1) / 2;
    const depth = k % 2 === 0 ? 30 : 24;
    return { x0, x1, cx, y0: RUFFLE_BASE + bow(x0), y1: RUFFLE_BASE + bow(x1), yc: RUFFLE_BASE + bow(cx) + depth };
  });
  // The frill's top edge is soft and slightly wavy where it is gathered onto the crown.
  let outline = `M ${RUFFLE_LEFT} ${RUFFLE_TOP + 10 + bow(RUFFLE_LEFT)}`;
  for (const lobe of lobes) outline += ` Q ${lobe.cx} ${RUFFLE_TOP - 6 + bow(lobe.cx)} ${lobe.x1} ${RUFFLE_TOP + 2 + bow(lobe.x1)}`;
  for (const lobe of [...lobes].reverse()) outline += ` L ${lobe.x1} ${lobe.y1} Q ${lobe.cx} ${lobe.yc} ${lobe.x0} ${lobe.y0}`;
  outline += " Z";
  return {
    outline,
    shadows: lobes.map((l) => `M ${l.x0 + 4} ${l.y0 + 4} Q ${l.cx} ${l.yc - 5} ${l.x1 - 4} ${l.y1 + 4}`),
    creases: lobes.slice(1).map((l) => `M ${l.x0} ${RUFFLE_TOP + 8 + bow(l.x0)} Q ${l.x0 + 3} ${(RUFFLE_TOP + l.y0) / 2 + 6} ${l.x0} ${l.y0 + 6}`),
    highlights: lobes.map((l) => ({ cx: l.cx, cy: (RUFFLE_TOP + l.yc) / 2 - 2, rx: RUFFLE_STEP * 0.3 })),
  };
})();

// ─── Component ───────────────────────────────────────────────────────────────

export function BonnetPreview({ design, className, label }: { design: BonnetDesign; className?: string; label?: string }) {
  const rawId = useId();
  const uid = `bp${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const font = design.font ?? DEFAULT_PERSONALIZATION.font;
  const threadId = design.thread ?? DEFAULT_PERSONALIZATION.thread;
  const bandId = design.band ?? DEFAULT_PERSONALIZATION.band;
  const motif = design.motif ?? DEFAULT_PERSONALIZATION.motif;

  const satin = design.satinHex && /^#?[0-9a-f]{3,6}$/i.test(design.satinHex) ? design.satinHex : FALLBACK_SATIN;
  const isLightSatin = luminance(satin) > 0.45;
  const bandBase = BAND_COLOURS.find((entry) => entry.id === bandId)?.hex ?? darken(satin, 0.28);
  const thread = THREAD_COLOURS.find((entry) => entry.id === threadId) ?? THREAD_COLOURS[0];
  const style = LETTERING_STYLES[font];

  const placeholder = design.name.trim() === "";
  const text = placeholder ? "Your name" : design.name.trim();
  const shown = style.uppercase ? text.toUpperCase() : text;

  // Measure the real rendered width (fonts load lazily) so the name always fits the band.
  const textRef = useRef<SVGTextElement>(null);
  const [measured, setMeasured] = useState<{ key: string; width: number } | null>(null);
  const measureKey = `${font}|${shown}`;

  useEffect(() => {
    let active = true;
    const measure = () => {
      const node = textRef.current;
      if (!active || !node) return;
      const width = node.getComputedTextLength();
      if (width > 0) setMeasured({ key: measureKey, width });
    };
    const frame = requestAnimationFrame(measure);
    const fonts = typeof document !== "undefined" ? document.fonts : undefined;
    fonts?.ready.then(measure).catch(() => undefined);
    fonts?.addEventListener("loadingdone", measure);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      fonts?.removeEventListener("loadingdone", measure);
    };
  }, [measureKey]);

  const textWidth =
    measured?.key === measureKey ? measured.width : shown.length * style.fontSize * WIDTH_ESTIMATE[font] + 4;
  const motifSpace = motif === "none" ? 0 : MOTIF_SIZE + MOTIF_GAP;
  const total = textWidth + motifSpace;
  const scale = Math.min(1, MAX_TEXT_WIDTH / total);
  const fillThread = thread.metallic ? `url(#${uid}-thread)` : thread.hex;
  const transition = { transition: "stop-color 0.6s ease, fill 0.6s ease" } as const;

  return (
    <svg
      viewBox="0 0 640 540"
      role="img"
      aria-label={label ?? `Preview of a ${placeholder ? "" : `"${text}" `}personalised satin bonnet`}
      className={cn(letteringFontVariables, "block h-auto w-full select-none", className)}
    >
      <defs>
        <radialGradient id={`${uid}-crown`} cx="38%" cy="26%" r="78%">
          <stop offset="0%" style={{ ...transition, stopColor: lighten(satin, isLightSatin ? 0.55 : 0.42) }} />
          <stop offset="32%" style={{ ...transition, stopColor: lighten(satin, 0.08) }} />
          <stop offset="72%" style={{ ...transition, stopColor: satin }} />
          <stop offset="100%" style={{ ...transition, stopColor: darken(satin, 0.32) }} />
        </radialGradient>
        <linearGradient id={`${uid}-ruffle`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ ...transition, stopColor: lighten(satin, 0.3) }} />
          <stop offset="55%" style={{ ...transition, stopColor: satin }} />
          <stop offset="100%" style={{ ...transition, stopColor: darken(satin, 0.22) }} />
        </linearGradient>
        <linearGradient id={`${uid}-band`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" style={{ ...transition, stopColor: darken(bandBase, 0.42) }} />
          <stop offset="20%" style={{ ...transition, stopColor: bandBase }} />
          <stop offset="46%" style={{ ...transition, stopColor: lighten(bandBase, 0.1) }} />
          <stop offset="80%" style={{ ...transition, stopColor: bandBase }} />
          <stop offset="100%" style={{ ...transition, stopColor: darken(bandBase, 0.42) }} />
        </linearGradient>
        <linearGradient id={`${uid}-thread`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style={{ ...transition, stopColor: lighten(thread.hex, 0.5) }} />
          <stop offset="45%" style={{ ...transition, stopColor: thread.hex }} />
          <stop offset="70%" style={{ ...transition, stopColor: darken(thread.hex, 0.22) }} />
          <stop offset="100%" style={{ ...transition, stopColor: lighten(thread.hex, 0.25) }} />
        </linearGradient>
        <pattern id={`${uid}-weave`} width="12" height="10" patternUnits="userSpaceOnUse">
          <path d="M0 5 Q3 1.5 6 5 T12 5" fill="none" stroke="#fff" strokeOpacity="0.07" strokeWidth="1.2" />
          <path d="M0 9 Q3 5.5 6 9 T12 9" fill="none" stroke="#000" strokeOpacity="0.1" strokeWidth="1" />
        </pattern>
        <clipPath id={`${uid}-crown-clip`}>
          <path d={CROWN_PATH} />
        </clipPath>
        <filter id={`${uid}-soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={`${uid}-haze`} x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="16" />
        </filter>
        <filter id={`${uid}-ground`} x="-30%" y="-200%" width="160%" height="500%">
          <feGaussianBlur stdDeviation="12" />
        </filter>
        <filter id={`${uid}-raised`} x="-10%" y="-30%" width="120%" height="160%">
          <feDropShadow dx="0" dy="1.8" stdDeviation="1.2" floodColor="#000" floodOpacity="0.45" />
        </filter>
      </defs>

      {/* Ground shadow */}
      <ellipse cx={CENTER_X} cy="492" rx="218" ry="20" fill="#2a1d17" opacity="0.22" filter={`url(#${uid}-ground)`} />

      {/* Crown */}
      <path d={CROWN_PATH} fill={`url(#${uid}-crown)`} />
      <g clipPath={`url(#${uid}-crown-clip)`}>
        {FOLDS.map((fold) => (
          <g key={fold.d}>
            <path
              d={fold.d}
              fill="none"
              stroke="#000"
              strokeOpacity={(isLightSatin ? 0.08 : 0.16) * (fold.deep ? 1.4 : 1)}
              strokeWidth={fold.shadow}
              filter={`url(#${uid}-soft)`}
            />
            <path
              d={fold.d}
              transform="translate(10 -2)"
              fill="none"
              stroke="#fff"
              strokeOpacity={fold.deep ? 0.22 : 0.13}
              strokeWidth={fold.shine}
              filter={`url(#${uid}-soft)`}
            />
          </g>
        ))}
        <ellipse cx="258" cy="150" rx="150" ry="62" fill="#fff" opacity="0.16" filter={`url(#${uid}-haze)`} />
      </g>

      {/* Band */}
      <path d={BAND_PATH} fill={`url(#${uid}-band)`} />
      <path d={BAND_PATH} fill={`url(#${uid}-weave)`} />
      <path d="M 112 340 Q 320 356 528 340" fill="none" stroke="#000" strokeOpacity="0.35" strokeWidth="14" filter={`url(#${uid}-soft)`} />
      <path d={BAND_STITCH} fill="none" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.4" strokeDasharray="6 5" />

      {/* Ruffle */}
      <path d={RUFFLE.outline} fill={`url(#${uid}-ruffle)`} />
      {RUFFLE.shadows.map((d) => (
        <path key={d} d={d} fill="none" stroke={darken(satin, 0.45)} strokeOpacity="0.35" strokeWidth="2" />
      ))}
      {RUFFLE.highlights.map((h) => (
        <ellipse key={h.cx} cx={h.cx} cy={h.cy} rx={h.rx} ry="9" fill="#fff" opacity={isLightSatin ? 0.32 : 0.2} filter={`url(#${uid}-soft)`} />
      ))}
      {RUFFLE.creases.map((d) => (
        <path key={d} d={d} fill="none" stroke={darken(satin, 0.4)} strokeOpacity="0.3" strokeWidth="1.5" />
      ))}
      <path
        d={`M ${RUFFLE_LEFT + 10} ${RUFFLE_TOP + 12 + bow(RUFFLE_LEFT + 10)} Q 320 ${RUFFLE_TOP + 16} ${RUFFLE_RIGHT - 10} ${RUFFLE_TOP + 12 + bow(RUFFLE_RIGHT - 10)}`}
        fill="none"
        stroke={darken(satin, 0.35)}
        strokeOpacity="0.3"
        strokeWidth="1.5"
        strokeDasharray="2 5"
      />

      {/* Lettering */}
      <g
        transform={`translate(${CENTER_X} ${TEXT_Y}) scale(${scale}) translate(${-total / 2} 0)`}
        filter={`url(#${uid}-raised)`}
        opacity={placeholder ? 0.45 : 1}
        style={{ transition: "opacity 0.3s ease" }}
      >
        {motif !== "none" ? (
          <g transform={`translate(0 ${-MOTIF_SIZE / 2}) scale(${MOTIF_SIZE / 100})`}>
            <MotifShape motif={motif} fill={fillThread} detail={bandBase} />
          </g>
        ) : null}
        <text
          ref={textRef}
          x={motifSpace}
          y={0}
          dominantBaseline="central"
          fill={fillThread}
          style={{
            fontFamily: style.fontFamily,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            letterSpacing: style.letterSpacing,
            transition: "fill 0.6s ease",
          }}
        >
          {shown}
        </text>
      </g>
    </svg>
  );
}
