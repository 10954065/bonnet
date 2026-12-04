import * as THREE from "three";

import { letteringFontVariables } from "@/components/personalize/fonts";
import type { MotifId } from "@/lib/personalization/options";

import { motifMarkup } from "./motif-markup";

/**
 * Turns the customer's name (and motif) into embroidery textures: a colour
 * map with satin-stitch striations and a matching normal map so the thread
 * catches the light as a raised surface. The textures are projected onto
 * the fabric as a decal, so the lettering follows every fold underneath it.
 */

export interface EmbroiderySpec {
  name: string;
  /** CSS font-family; CSS variables (next/font faces) are resolved when drawing. */
  fontFamily: string;
  fontWeight: number;
  /** Extra spacing between letters, in em. */
  letterSpacingEm: number;
  uppercase: boolean;
  threadHex: string;
  metallic: boolean;
  motif: MotifId;
  /** Colour of the fine detail lines inside the motif (the fabric showing through). */
  motifDetailHex: string;
  /** Width ÷ height of the embroidery area on the bonnet. */
  aspect: number;
}

export interface EmbroideryTextures {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

const WIDTH = 1024;
const STITCH_SPACING = 5;

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Motif image failed to load"));
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

function shade(hex: string, amount: number): string {
  const colour = new THREE.Color(hex);
  return `#${(amount >= 0 ? colour.lerp(new THREE.Color("#ffffff"), amount) : colour.lerp(new THREE.Color("#000000"), -amount)).getHexString()}`;
}

/** Draws the lettering + motif in thread colour and returns the canvas. */
/** Expands CSS variables in a font-family the way the page would. */
function resolveFontFamily(css: string): string {
  if (!css.includes("var(")) return css;
  const probe = document.createElement("span");
  probe.className = letteringFontVariables;
  probe.style.fontFamily = css;
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).fontFamily;
  probe.remove();
  return resolved || "serif";
}

async function drawArtwork(spec: EmbroiderySpec & { withMotif: boolean }, height: number): Promise<HTMLCanvasElement> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");

  const text = spec.uppercase ? spec.name.toUpperCase() : spec.name;
  const motif = spec.withMotif && spec.motif !== "none" ? await loadSvg(motifMarkup(spec.motif, spec.threadHex, spec.motifDetailHex)) : null;
  const motifSize = motif ? height * 0.62 : 0;
  const gap = motif ? height * 0.12 : 0;
  const available = WIDTH * 0.92 - motifSize - gap;

  // Fit the name to the space: as large as the band allows, never wider than it.
  let fontSize = height * (spec.uppercase ? 0.46 : 0.7);
  const setFont = () => {
    ctx.font = `${spec.fontWeight} ${fontSize}px ${spec.fontFamily}`;
    ctx.letterSpacing = `${spec.letterSpacingEm * fontSize}px`;
  };
  setFont();
  while (ctx.measureText(text).width > available && fontSize > 12) {
    fontSize *= 0.94;
    setFont();
  }
  const textWidth = ctx.measureText(text).width;
  const total = textWidth + gap + motifSize;
  const left = (WIDTH - total) / 2;

  const fill = spec.metallic
    ? (() => {
        const gradient = ctx.createLinearGradient(0, height * 0.2, 0, height * 0.8);
        gradient.addColorStop(0, shade(spec.threadHex, 0.45));
        gradient.addColorStop(0.45, spec.threadHex);
        gradient.addColorStop(1, shade(spec.threadHex, -0.3));
        return gradient;
      })()
    : spec.threadHex;

  ctx.textBaseline = "middle";
  ctx.fillStyle = fill;
  ctx.fillText(text, left, height * 0.54);
  if (motif) {
    // The motif SVG is drawn in its own colours (thread + band detail) by the caller.
    ctx.drawImage(motif, left + textWidth + gap, (height - motifSize) / 2, motifSize, motifSize);
  }

  // Satin stitches: fine diagonal striations, only where thread was laid.
  ctx.globalCompositeOperation = "source-atop";
  ctx.lineWidth = 1.4;
  for (let x = -height; x < WIDTH + height; x += STITCH_SPACING) {
    ctx.strokeStyle = (x / STITCH_SPACING) % 2 === 0 ? "rgba(0,0,0,0.16)" : "rgba(255,255,255,0.12)";
    ctx.beginPath();
    ctx.moveTo(x, height);
    ctx.lineTo(x + height * 0.55, 0);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = "source-over";
  return canvas;
}

/** Height from the artwork's coverage plus stitch ridges, turned into a tangent-space normal map. */
function normalsFrom(artwork: HTMLCanvasElement): HTMLCanvasElement {
  const { width, height } = artwork;
  const source = artwork.getContext("2d")!.getImageData(0, 0, width, height).data;
  const heightAt = (x: number, y: number) => {
    const cx = Math.min(width - 1, Math.max(0, x));
    const cy = Math.min(height - 1, Math.max(0, y));
    const i = (cy * width + cx) * 4;
    const alpha = source[i + 3] / 255;
    const luminance = (source[i] + source[i + 1] + source[i + 2]) / 765;
    return alpha * (0.85 + 0.15 * luminance);
  };
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d")!;
  const image = ctx.createImageData(width, height);
  const strength = 3;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const dx = (heightAt(x - 1, y) - heightAt(x + 1, y)) * strength;
      const dy = (heightAt(x, y + 1) - heightAt(x, y - 1)) * strength;
      const length = Math.hypot(dx, dy, 1);
      const i = (y * width + x) * 4;
      image.data[i] = ((dx / length) * 0.5 + 0.5) * 255;
      image.data[i + 1] = ((dy / length) * 0.5 + 0.5) * 255;
      image.data[i + 2] = ((1 / length) * 0.5 + 0.5) * 255;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return out;
}

export async function createEmbroideryTextures(input: EmbroiderySpec): Promise<EmbroideryTextures> {
  const spec = { ...input, fontFamily: resolveFontFamily(input.fontFamily), withMotif: true };
  const height = Math.max(96, Math.round(WIDTH / Math.max(1, spec.aspect)));
  // Wait for the lettering face so the first texture isn't drawn in a fallback font.
  await document.fonts?.load(`${spec.fontWeight} 64px ${spec.fontFamily}`, spec.name).catch(() => undefined);
  let artwork = await drawArtwork(spec, height);
  let normals: HTMLCanvasElement;
  try {
    normals = normalsFrom(artwork);
  } catch {
    // Some browsers mark a canvas unreadable once an SVG is drawn on it (and
    // WebGL refuses such canvases). Fall back to the lettering alone.
    artwork = await drawArtwork({ ...spec, withMotif: false }, height);
    normals = normalsFrom(artwork);
  }
  const map = new THREE.CanvasTexture(artwork);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return { map, normalMap: new THREE.CanvasTexture(normals) };
}
