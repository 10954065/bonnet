import { brand } from "@/config/brand";

/**
 * The Mandy Hand Made logo mark: an italic "M" wearing a ruffled satin bonnet.
 *
 * This module is the single source for the mark. The favicon (`src/app/icon.svg`
 * and `favicon.ico`), the app icons, the Apple touch icon and the files in
 * `public/brand/` are all drawn from it — run `npm run brand:icons` after a change.
 *
 * The "M" is the capital from Cormorant Garamond SemiBold Italic (the site's serif,
 * SIL Open Font License 1.1, which allows use in logos), converted to an outline so
 * the mark needs no font. A same-colour stroke thickens its hairlines so the letter
 * still reads at 16 px in a browser tab.
 */

/** The mark is drawn on a 64 × 64 grid. */
export const LOGO_SIZE = 64;

/** Cormorant Garamond SemiBold Italic "M" at 100 units per em, baseline at y = 0. */
const M_OUTLINE =
  "M46.30 0L46.30 0Q46 0 46-0.60Q46-1.20 46.30-1.20L46.30-1.20Q49.20-1.20 50.70-1.70Q52.20-2.20 52.90-3.70Q53.60-5.20 54-8.10L54-8.10L61.50-58.20L63.90-61.30L33.30-0.70Q33.10-0.30 32.55-0.35Q32-0.40 31.90-0.80L31.90-0.80L20.60-54.20Q20-57.40 18.55-58.90Q17.10-60.40 15.45-60.85Q13.80-61.30 12.30-61.30L12.30-61.30Q12.10-61.30 12.10-61.90Q12.10-62.50 12.30-62.50L12.30-62.50Q13.60-62.50 15.15-62.40Q16.70-62.30 18.40-62.30L18.40-62.30Q20.80-62.30 22.65-62.40Q24.50-62.50 25.50-62.50L25.50-62.50Q26.60-62.50 27.20-61.50Q27.80-60.50 28.50-57.30L28.50-57.30L38.20-11.60L32.80-3.80L61-60Q62.30-62.50 64.50-62.50L64.50-62.50Q65.30-62.50 67.05-62.40Q68.80-62.30 70.20-62.30L70.20-62.30Q72.40-62.30 73.85-62.40Q75.30-62.50 76.80-62.50L76.80-62.50Q77-62.50 77-61.90Q77-61.30 76.80-61.30L76.80-61.30Q73.50-61.30 71.70-60.05Q69.90-58.80 69.30-54.60L69.30-54.60L62.40-8.10Q61.80-3.80 62.80-2.50Q63.80-1.20 67.80-1.20L67.80-1.20Q68.10-1.20 68.10-0.60Q68.10 0 67.80 0L67.80 0Q65.70 0 62.95-0.10Q60.20-0.20 57-0.20L57-0.20Q53.90-0.20 51.20-0.10Q48.50 0 46.30 0ZM1.50 0L1.50 0Q1.20 0 1.20-0.60Q1.20-1.20 1.50-1.20L1.50-1.20Q4.90-1.20 7.30-4Q9.70-6.80 10.70-12.10L10.70-12.10L19.70-60.20L21.80-60L13.20-12.30Q12.30-6.90 13.55-4.05Q14.80-1.20 18.30-1.20L18.30-1.20Q18.60-1.20 18.60-0.60Q18.60 0 18.30 0L18.30 0Q16.50 0 14.45-0.10Q12.40-0.20 9.80-0.20L9.80-0.20Q7.50-0.20 5.45-0.10Q3.40 0 1.50 0Z";
/** Horizontal extent and cap height of the outline above. */
const M_LEFT = 1.2;
const M_RIGHT = 77;
const M_CAP_HEIGHT = 62.5;

/** Placement on the 64 grid. */
const LETTER = { height: 31, baseline: 56, centreX: 31, stroke: 1.1 };
/** The bonnet sits on the letter's peaks, tipped to follow the italic slant. */
const BONNET = { centreX: 34, brimY: 21, width: 28, tilt: -8, lobes: 5, lobeDepth: 3.2 };
const CORNER_RADIUS = 14;

const fixed = (value: number) => Number(value.toFixed(2)).toString();

function letterTransform() {
  const scale = LETTER.height / M_CAP_HEIGHT;
  const x = LETTER.centreX - ((M_LEFT + M_RIGHT) / 2) * scale;
  return { transform: `translate(${fixed(x)} ${LETTER.baseline}) scale(${Number(scale.toFixed(4))})`, strokeWidth: fixed(LETTER.stroke / scale) };
}

function domePath() {
  const { centreX: x, brimY: y, width } = BONNET;
  const half = width / 2;
  const top = y - width * 0.56;
  return `M${fixed(x - half)} ${y}C${fixed(x - half)} ${fixed(top + 4)} ${fixed(x - half * 0.55)} ${fixed(top)} ${x} ${fixed(top)}C${fixed(x + half * 0.55)} ${fixed(top)} ${fixed(x + half)} ${fixed(top + 4)} ${fixed(x + half)} ${y}Z`;
}

/** The scalloped ruffle along the brim. */
function rufflePath() {
  const { centreX, brimY, width, lobes, lobeDepth } = BONNET;
  const left = centreX - width / 2 - 2;
  const span = width + 4;
  const lobe = span / lobes;
  const y = brimY + 0.5;
  let path = `M${fixed(left)} ${y}`;
  for (let index = 1; index <= lobes; index += 1) {
    path += `A${fixed(lobe / 2)} ${lobeDepth} 0 0 0 ${fixed(left + index * lobe)} ${y}`;
  }
  return `${path}L${fixed(left + span)} ${y - 2.5}L${fixed(left)} ${y - 2.5}Z`;
}

/** A satin highlight across the crown. */
function sheenPath() {
  const { centreX: x, brimY: y, width } = BONNET;
  const half = width / 2;
  const top = y - width * 0.56;
  return `M${fixed(x - half * 0.62)} ${y - 5}C${fixed(x - half * 0.55)} ${fixed(top + 4)} ${fixed(x - half * 0.2)} ${fixed(top + 2)} ${fixed(x + half * 0.1)} ${fixed(top + 2.2)}`;
}

export type LogoVariant = "tile" | "ink";

export interface LogoOptions {
  /** `tile`: satin mark on the night colour (app icons, favicon). `ink`: dark letter, gold bonnet, no background (light surfaces). */
  variant?: LogoVariant;
  /** Round the tile's corners (browser tabs). App icons stay square; the phone shapes them. */
  rounded?: boolean;
  /** Shrinks the mark toward the centre, as a fraction (maskable icons keep it inside the safe zone). */
  inset?: number;
}

const { night, espresso, cream, champagne, gold, goldDeep } = brand.colors;

/** The logo mark as a standalone SVG document. */
export function logoSvg({ variant = "tile", rounded = true, inset = 0 }: LogoOptions = {}): string {
  const tile = variant === "tile";
  const satin = "url(#satin)";
  const letter = letterTransform();
  const scale = 1 - inset;
  const offset = (LOGO_SIZE * inset) / 2;
  const background = tile ? `<rect width="${LOGO_SIZE}" height="${LOGO_SIZE}" rx="${rounded ? CORNER_RADIUS : 0}" fill="${night}"/>` : "";
  const group = inset > 0 ? `<g transform="translate(${fixed(offset)} ${fixed(offset)}) scale(${fixed(scale)})">` : "<g>";

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LOGO_SIZE} ${LOGO_SIZE}">`,
    `<title>${brand.name}</title>`,
    `<defs><linearGradient id="satin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${cream}"/><stop offset=".55" stop-color="${champagne}"/><stop offset="1" stop-color="${gold}"/></linearGradient></defs>`,
    background,
    group,
    `<path d="${M_OUTLINE}" transform="${letter.transform}" fill="${tile ? satin : espresso}" stroke="${tile ? champagne : espresso}" stroke-width="${letter.strokeWidth}" stroke-linejoin="round"/>`,
    `<g transform="rotate(${BONNET.tilt} ${BONNET.centreX} ${BONNET.brimY})">`,
    `<path d="${domePath()}" fill="${tile ? satin : gold}"/>`,
    `<path d="${sheenPath()}" fill="none" stroke="${cream}" stroke-opacity=".8" stroke-width="1.1" stroke-linecap="round"/>`,
    `<path d="${rufflePath()}" fill="${tile ? gold : goldDeep}"/>`,
    "</g></g></svg>",
  ].join("");
}

/** The mark as a data URI, for `<img>` (including inside `ImageResponse`). */
export function logoDataUri(options?: LogoOptions): string {
  return `data:image/svg+xml;base64,${Buffer.from(logoSvg(options)).toString("base64")}`;
}
