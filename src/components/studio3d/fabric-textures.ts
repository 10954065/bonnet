import * as THREE from "three";

import type { PatternStyle } from "@/lib/customization/options";

/**
 * Procedural fabric textures, generated in the browser so the studio needs no
 * downloads for them:
 * - a tileable micro-crease normal map and roughness map (satin is never
 *   perfectly flat — these break up reflections the way real cloth does);
 * - tileable pattern prints drawn on a canvas (one tile = one repeat).
 * Everything is cached and shared; callers must not dispose shared textures.
 */

const MAP_SIZE = 256;
const PATTERN_SIZE = 1024;

/** Deterministic pseudo-random numbers. */
function random(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
    state ^= state >>> 13;
    return state / 4294967295;
  };
}

/** Tileable value noise on an integer lattice that wraps every `period` cells. */
function tileNoise(period: number, seed: number) {
  const rand = random(seed);
  const lattice = Array.from({ length: period * period }, () => rand());
  const wrap = (n: number) => ((n % period) + period) % period;
  const at = (x: number, y: number) => lattice[wrap(y) * period + wrap(x)];
  return (u: number, v: number) => {
    const x = u * period;
    const y = v * period;
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const fx = x - xi;
    const fy = y - yi;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx;
    const bottom = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
    return top + (bottom - top) * sy;
  };
}

let fabricMaps: { normal: THREE.DataTexture; roughness: THREE.DataTexture } | null = null;

function dataTexture(data: Uint8Array): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, MAP_SIZE, MAP_SIZE, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Shared micro-crease maps. Materials clone them to set their own repeat. */
export function getFabricMaps(): { normal: THREE.DataTexture; roughness: THREE.DataTexture } {
  if (fabricMaps) return fabricMaps;
  const octaves = [tileNoise(8, 11), tileNoise(16, 23), tileNoise(32, 37), tileNoise(64, 51)];
  const weights = [0.5, 0.28, 0.15, 0.07];
  const height = new Float32Array(MAP_SIZE * MAP_SIZE);
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const u = x / MAP_SIZE;
      const v = y / MAP_SIZE;
      let h = 0;
      // Fine creases, slightly elongated along the weave as on pressed satin.
      for (let k = 0; k < octaves.length; k += 1) h += octaves[k](u, (v + u * 0.25) % 1) * weights[k];
      height[y * MAP_SIZE + x] = h;
    }
  }
  const normalData = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  const roughData = new Uint8Array(MAP_SIZE * MAP_SIZE * 4);
  const strength = 2.2;
  for (let y = 0; y < MAP_SIZE; y += 1) {
    for (let x = 0; x < MAP_SIZE; x += 1) {
      const h = (dx: number, dy: number) => height[((y + dy + MAP_SIZE) % MAP_SIZE) * MAP_SIZE + ((x + dx + MAP_SIZE) % MAP_SIZE)];
      const nx = (h(-1, 0) - h(1, 0)) * strength;
      const ny = (h(0, -1) - h(0, 1)) * strength;
      const length = Math.hypot(nx, ny, 1);
      const index = (y * MAP_SIZE + x) * 4;
      normalData[index] = Math.round(((nx / length) * 0.5 + 0.5) * 255);
      normalData[index + 1] = Math.round(((ny / length) * 0.5 + 0.5) * 255);
      normalData[index + 2] = Math.round(((1 / length) * 0.5 + 0.5) * 255);
      normalData[index + 3] = 255;
      // Slightly rougher in the creases, glossier on the flats.
      const rough = Math.round(255 * Math.min(1, 0.82 + Math.abs(nx + ny) * 1.6));
      roughData.set([rough, rough, rough, 255], index);
    }
  }
  fabricMaps = { normal: dataTexture(normalData), roughness: dataTexture(roughData) };
  return fabricMaps;
}

// ─── Pattern prints ──────────────────────────────────────────────────────────

/** Draws a shape at every wrapped position so it continues seamlessly across tile edges. */
function wrapped(size: number, x: number, y: number, reach: number, draw: (x: number, y: number) => void) {
  for (const dx of [-size, 0, size]) {
    for (const dy of [-size, 0, size]) {
      const px = x + dx;
      const py = y + dy;
      if (px + reach >= 0 && px - reach <= size && py + reach >= 0 && py - reach <= size) draw(px, py);
    }
  }
}

function mix(hexA: string, hexB: string, t: number): string {
  return `#${new THREE.Color(hexA).lerp(new THREE.Color(hexB), t).getHexString()}`;
}

function drawDots(ctx: CanvasRenderingContext2D, size: number, ink: string) {
  const per = 4;
  const step = size / per;
  ctx.fillStyle = ink;
  for (let row = 0; row < per; row += 1) {
    for (let column = 0; column < per; column += 1) {
      const x = column * step + (row % 2 ? step / 2 : 0) + step / 4;
      const y = row * step + step / 4;
      wrapped(size, x, y, step * 0.2, (px, py) => {
        ctx.beginPath();
        ctx.arc(px, py, step * 0.17, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }
}

function drawLeopard(ctx: CanvasRenderingContext2D, size: number, ink: string, base: string) {
  const rand = random(4242);
  const centre = mix(base, ink, 0.35);
  for (let k = 0; k < 34; k += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.035 + rand() * 0.035);
    const tilt = rand() * Math.PI;
    const pieces = 3 + Math.floor(rand() * 3);
    const jitter = Array.from({ length: pieces * 2 }, () => rand());
    wrapped(size, x, y, r * 2, (px, py) => {
      // A rosette: a broken dark ring around a warmer centre.
      ctx.fillStyle = centre;
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.05, r * 0.8, tilt, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      for (let p = 0; p < pieces; p += 1) {
        const a = (p / pieces) * Math.PI * 2 + jitter[p] * 0.6;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * r * 1.15, py + Math.sin(a) * r * 0.95, r * (0.34 + jitter[pieces + p] * 0.2), r * 0.2, a + Math.PI / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
  for (let k = 0; k < 40; k += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.006 + rand() * 0.01);
    wrapped(size, x, y, r, (px, py) => {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function drawFloral(ctx: CanvasRenderingContext2D, size: number, ink: string, base: string) {
  const rand = random(777);
  const petal = mix(base, ink, 0.8);
  const leaf = mix(ink, "#3b5a3a", 0.55);
  const heart = mix(ink, "#f3d28b", 0.6);
  for (let k = 0; k < 14; k += 1) {
    const x = rand() * size;
    const y = rand() * size;
    const r = size * (0.04 + rand() * 0.035);
    const turn = rand() * Math.PI;
    wrapped(size, x, y, r * 2.4, (px, py) => {
      ctx.fillStyle = leaf;
      for (const a of [turn + 0.9, turn + 3.6]) {
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * r * 1.6, py + Math.sin(a) * r * 1.6, r * 0.7, r * 0.28, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = petal;
      for (let p = 0; p < 5; p += 1) {
        const a = turn + (p / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(px + Math.cos(a) * r * 0.7, py + Math.sin(a) * r * 0.7, r * 0.62, r * 0.4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = heart;
      ctx.beginPath();
      ctx.arc(px, py, r * 0.3, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function drawAbstract(ctx: CanvasRenderingContext2D, size: number, ink: string, base: string) {
  const rand = random(99);
  ctx.lineCap = "round";
  for (let k = 0; k < 7; k += 1) {
    const y0 = (k / 7) * size + rand() * 30;
    ctx.strokeStyle = k % 2 ? ink : mix(base, ink, 0.45);
    ctx.lineWidth = size * (0.012 + rand() * 0.02);
    for (const offset of [-size, 0, size]) {
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        // A whole number of waves across the tile keeps the edges continuous.
        const y = y0 + offset + Math.sin((x / size) * Math.PI * 2 * (1 + (k % 3)) + k) * size * 0.05;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}

const patternCache = new Map<string, THREE.CanvasTexture>();
const PATTERN_CACHE_LIMIT = 12;

/** A tileable print: the satin colour as the ground, the option's ink on top. Shared — don't dispose. */
export function getPatternTexture(style: Exclude<PatternStyle, "image">, baseHex: string, inkHex: string): THREE.CanvasTexture {
  const key = `${style}|${baseHex}|${inkHex}`;
  const cached = patternCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = PATTERN_SIZE;
  canvas.height = PATTERN_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available");
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, PATTERN_SIZE, PATTERN_SIZE);
  if (style === "dots") drawDots(ctx, PATTERN_SIZE, inkHex);
  else if (style === "leopard") drawLeopard(ctx, PATTERN_SIZE, inkHex, baseHex);
  else if (style === "floral") drawFloral(ctx, PATTERN_SIZE, inkHex, baseHex);
  else drawAbstract(ctx, PATTERN_SIZE, inkHex, baseHex);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  if (patternCache.size >= PATTERN_CACHE_LIMIT) {
    const oldest = patternCache.keys().next().value;
    if (oldest !== undefined) {
      patternCache.get(oldest)?.dispose();
      patternCache.delete(oldest);
    }
  }
  patternCache.set(key, texture);
  return texture;
}
