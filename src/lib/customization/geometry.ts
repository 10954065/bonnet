import type { Construction } from "./construction";

/**
 * Reference geometry for a bonnet, generated from its construction.
 *
 * Pure TypeScript (no three.js) so the same code builds the model in the
 * browser, exports GLB files for Blender (scripts/3d) and runs in unit tests.
 *
 * The crown is modelled the way it is sewn: a circle of fabric whose edge is
 * pulled in by elastic. Wherever the cut fabric is longer than the shape it
 * covers, the surplus becomes gathered folds — so fold depth follows the
 * construction instead of being painted on. UVs come from that flat circle,
 * which makes patterns follow the fabric into every fold. Units are cm;
 * y is up, the front of the bonnet faces +z.
 */

export type ZoneId = "outer" | "lining" | "band" | "ruffle" | "elastic" | "stitching";

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  /** Per-vertex ambient occlusion (1 = open, lower = inside a fold), measured from the geometry. */
  occlusion: Float32Array;
}

export type Vec3 = [number, number, number];

export interface SurfaceAnchor {
  position: Vec3;
  normal: Vec3;
  /** Points "up" along the surface — the top of the lettering. */
  up: Vec3;
  widthCm: number;
  heightCm: number;
}

export interface BonnetGeometry {
  zones: Partial<Record<ZoneId, MeshData>>;
  /** Where the name is embroidered. */
  embroidery: SurfaceAnchor;
  metrics: { openingCircumferenceCm: number; crownWidthCm: number; heightCm: number };
  bounds: { min: Vec3; max: Vec3 };
}

export type GeometryQuality = "high" | "low";

/** One UV unit spans this many centimetres of fabric in every zone, so patterns keep their real size. */
export const UV_UNIT_CM = 100;

const TAU = Math.PI * 2;
const BAND_THICKNESS_CM = 0.9;
const LINING_OFFSET_CM = 0.3;
const CASING_RADIUS_CM = 0.55;
const STITCH_LENGTH_CM = 0.34;
const STITCH_PITCH_CM = 0.56;
/** How strongly fold valleys darken, per cm of depth, and the darkest they get. */
const OCCLUSION_PER_CM = 0.9;
const OCCLUSION_MAX = 0.42;

// ─── Small maths helpers ─────────────────────────────────────────────────────

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function normalize(v: Vec3): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// ─── Deterministic noise (same seed → same creases on every device) ──────────

function hash3(x: number, y: number, z: number, seed: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x1b873593) ^ Math.imul(seed + 1, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967295;
}

/** Smooth value noise in [0, 1]. */
function noise3(x: number, y: number, z: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fy = y - yi;
  const fz = z - zi;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);
  const corner = (dx: number, dy: number, dz: number) => hash3(xi + dx, yi + dy, zi + dz, seed);
  const x00 = lerp(corner(0, 0, 0), corner(1, 0, 0), u);
  const x10 = lerp(corner(0, 1, 0), corner(1, 1, 0), u);
  const x01 = lerp(corner(0, 0, 1), corner(1, 0, 1), u);
  const x11 = lerp(corner(0, 1, 1), corner(1, 1, 1), u);
  return lerp(lerp(x00, x10, v), lerp(x01, x11, v), w);
}

function fbm3(x: number, y: number, z: number, seed: number, octaves = 3): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  let norm = 0;
  for (let octave = 0; octave < octaves; octave += 1) {
    sum += amplitude * noise3(x * frequency, y * frequency, z * frequency, seed + octave * 31);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum / norm;
}

/** Noise around a circle — periodic in theta, with about `features` bumps per turn. Range [-1, 1]. */
function ringNoise(theta: number, features: number, seed: number, along = 0): number {
  const radius = features / Math.PI;
  return noise3(radius * Math.cos(theta) + 50, radius * Math.sin(theta) + 50, along, seed) * 2 - 1;
}

/** Sharpens a sine into the crisp ridge / soft valley shape of gathered satin. */
function pleat(phase: number): number {
  const s = Math.sin(phase);
  return Math.sign(s) * Math.abs(s) ** 0.72;
}

// ─── Grid surfaces ───────────────────────────────────────────────────────────

type SurfaceFn = (u: number, v: number) => Vec3;
type UvFn = (u: number, v: number) => [number, number];

/**
 * Samples a surface that wraps around in u. Normals come from neighbouring
 * samples (seamless across the wrap) and are turned to face `outward`.
 */
function wrappedGrid(columns: number, rows: number, surface: SurfaceFn, uv: UvFn, outward: (point: Vec3, u: number, v: number) => Vec3): MeshData {
  const grid: Vec3[][] = [];
  for (let row = 0; row <= rows; row += 1) {
    const v = row / rows;
    const line: Vec3[] = [];
    for (let column = 0; column < columns; column += 1) line.push(surface(column / columns, v));
    grid.push(line);
  }

  const normalAt = (row: number, column: number): Vec3 => {
    const line = grid[row];
    const du = sub(line[(column + 1) % columns], line[(column - 1 + columns) % columns]);
    const dv = sub(grid[Math.min(rows, row + 1)][column], grid[Math.max(0, row - 1)][column]);
    let n = cross(du, dv);
    if (Math.hypot(n[0], n[1], n[2]) < 1e-9) {
      // Degenerate (e.g. the crown's apex): average the triangle fan to the next ring.
      const next = grid[Math.min(rows, row + 1)];
      const centre = line[column];
      const quarter = Math.max(1, Math.floor(columns / 4));
      n = [0, 0, 0];
      for (let k = 0; k < columns; k += Math.max(1, Math.floor(columns / 8))) {
        const c = cross(sub(next[k], centre), sub(next[(k + quarter) % columns], centre));
        n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]];
      }
    }
    return normalize(n);
  };

  // Orientation is decided once, from a sample in the middle of the surface.
  const midRow = Math.floor(rows / 2);
  const sign = dot(normalAt(midRow, 0), outward(grid[midRow][0], 0, midRow / rows)) >= 0 ? 1 : -1;

  const stride = columns + 1;
  const vertexCount = (rows + 1) * stride;
  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const occlusion = new Float32Array(vertexCount);
  for (let row = 0; row <= rows; row += 1) {
    for (let column = 0; column <= columns; column += 1) {
      const source = column % columns;
      const index = row * stride + column;
      const n = normalAt(row, source);
      const p = grid[row][source];
      positions.set(p, index * 3);
      normals.set([n[0] * sign, n[1] * sign, n[2] * sign], index * 3);
      uvs.set(uv(column / columns, row / rows), index * 2);
      // A vertex sitting below its neighbours (along its normal) is inside a fold valley.
      const around = [
        grid[row][(source + 2) % columns],
        grid[row][(source - 2 + columns) % columns],
        grid[Math.min(rows, row + 1)][source],
        grid[Math.max(0, row - 1)][source],
      ];
      const average: Vec3 = [0, 0, 0];
      for (const q of around) {
        average[0] += q[0] / 4;
        average[1] += q[1] / 4;
        average[2] += q[2] / 4;
      }
      const depth = dot(sub(average, p), n) * sign;
      occlusion[index] = 1 - clamp(depth * OCCLUSION_PER_CM, 0, OCCLUSION_MAX);
    }
  }

  const indices = new Uint32Array(rows * columns * 6);
  let cursor = 0;
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const a = row * stride + column;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      // (a, b, c) winds the same way as cross(du, dv); flip when the normals were flipped.
      if (sign > 0) indices.set([a, b, c, b, d, c], cursor);
      else indices.set([a, c, b, b, c, d], cursor);
      cursor += 6;
    }
  }
  return { positions, normals, uvs, indices, occlusion };
}

// ─── Crown profile ───────────────────────────────────────────────────────────

interface ProfilePoint {
  r: number;
  y: number;
  /** Unit tangent pointing from the apex towards the rim. */
  tr: number;
  ty: number;
}

/** The crown's side silhouette, from the apex (v = 0) to the opening (v = 1), parameterised by arc length. */
function crownProfile(openingRadius: number, construction: Construction) {
  const R = openingRadius * construction.crownVolume;
  const H = openingRadius * construction.crownHeight;
  // A soft puff: nearly flat on top, widest a little above half height, then
  // tucked sharply into the opening so the crown overhangs the band.
  const control: [number, number][] = [
    [0, H],
    [0.62 * R, 0.97 * H],
    [0.96 * R, 0.78 * H],
    [R, 0.52 * H],
    [0.93 * R, 0.27 * H],
    [lerp(R, openingRadius, 0.62), 0.08 * H],
    [openingRadius, 0],
  ];
  // A mirrored ghost point keeps the apex smooth; a continued one ends the curve cleanly.
  const last = control[control.length - 1];
  const beforeLast = control[control.length - 2];
  const points: [number, number][] = [[-control[1][0], control[1][1]], ...control, [2 * last[0] - beforeLast[0], 2 * last[1] - beforeLast[1]]];

  const samples: [number, number][] = [];
  const perSegment = 48;
  for (let segment = 1; segment < points.length - 2; segment += 1) {
    const [p0, p1, p2, p3] = [points[segment - 1], points[segment], points[segment + 1], points[segment + 2]];
    for (let step = 0; step < perSegment; step += 1) {
      const t = step / perSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const catmull = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      samples.push([catmull(p0[0], p1[0], p2[0], p3[0]), catmull(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  samples.push(last);

  const cumulative = [0];
  for (let i = 1; i < samples.length; i += 1) {
    cumulative.push(cumulative[i - 1] + Math.hypot(samples[i][0] - samples[i - 1][0], samples[i][1] - samples[i - 1][1]));
  }
  const length = cumulative[cumulative.length - 1];

  function at(v: number): ProfilePoint {
    const target = clamp(v, 0, 1) * length;
    let low = 0;
    let high = cumulative.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (cumulative[mid] < target) low = mid;
      else high = mid;
    }
    const span = cumulative[high] - cumulative[low] || 1;
    const t = (target - cumulative[low]) / span;
    const tangent = normalize([samples[high][0] - samples[low][0], samples[high][1] - samples[low][1], 0]);
    return {
      r: Math.max(0, lerp(samples[low][0], samples[high][0], t)),
      y: lerp(samples[low][1], samples[high][1], t),
      tr: tangent[0],
      ty: tangent[1],
    };
  }

  return { at, length, R, H };
}

// ─── The bonnet ──────────────────────────────────────────────────────────────

/**
 * Builds the reference bonnet for a head circumference. Only what really
 * changes with size is scaled: the band height, frill width, seams and
 * stitches keep their real measurements and the number of gathers stays the
 * same — a larger size is wider, not thicker-seamed.
 */
export function buildBonnet(construction: Construction, headCircumferenceCm: number, quality: GeometryQuality = "high"): BonnetGeometry {
  const c = construction;
  const openingRadius = headCircumferenceCm / TAU;
  const profile = crownProfile(openingRadius, c);
  const N = c.gatherCount;
  const seed = c.seed;
  const banded = c.style === "BANDED";
  /** Banded crowns tuck a seam allowance down inside the band. */
  const crownDrop = banded ? 0.6 : 0;
  const backDropCm = c.backDrop * openingRadius;
  /** 0 at the front, 1 at the back — the opening tilts so the back covers the nape. */
  const backness = (theta: number) => (1 - Math.sin(theta)) / 2;

  const columns = Math.max(96, N * (quality === "high" ? 6 : 4));
  const rows = quality === "high" ? 96 : 64;

  function crownPoint(theta: number, v: number, inset: number, foldScale: number): Vec3 {
    const p = profile.at(v);
    const nr = -p.ty;
    const ny = p.tr;
    // Surplus fabric at this height: the flat circle's ring is longer than the shape's.
    const fabricRadius = v * profile.length;
    const surplus = p.r > 1e-6 ? Math.max(0, fabricRadius / p.r - 1) : 0;
    const wavelength = (TAU * Math.max(p.r, 0.5)) / N;
    const maxDepth = Math.min(c.gatherDepthCm, 0.42 * wavelength);
    // Gathers run up from the elastic and die out a few centimetres above it, each to its own height.
    const start = 0.5 + 0.16 * (ringNoise(theta, 11, seed + 3) * 0.5 + 0.5);
    let amplitude = Math.min(maxDepth, (wavelength * Math.sqrt(surplus)) / Math.PI);
    // At the seam the gathers are stitched flat into the band or casing.
    amplitude *= smoothstep(start, start + 0.32, v) * (1 - 0.8 * smoothstep(0.92, 1, v));
    const phase = N * theta + 2.6 * ringNoise(theta, 5, seed + 1, v * 1.5) + 1.1 * ringNoise(theta, 15, seed + 2, v * 3);
    const variation = 0.4 + 1.0 * (ringNoise(theta, N * 0.3, seed + 4, v * 2) * 0.5 + 0.5);
    // Above the gathers the satin settles into a few soft billows.
    const billow = 0.75 * ringNoise(theta, 7, seed + 5, v * 2.2) * smoothstep(0.08, 0.45, v) * (1 - smoothstep(0.75, 0.98, v));
    const fold = (amplitude * pleat(phase) * variation + billow) * foldScale;

    const baseX = p.r * Math.cos(theta);
    const baseZ = p.r * Math.sin(theta);
    const k = 1 / (0.45 * profile.R);
    const drape = (fbm3(baseX * k, p.y * k, baseZ * k, seed + 9) - 0.5) * 2 * (0.35 + 0.3 * c.gatherDepthCm) * smoothstep(0.02, 0.25, v);
    const offset = fold + drape - inset;
    // The last centimetre of crown is tucked inside the band's top fold.
    const tuck = banded ? 0.45 * smoothstep(0.92, 1, v) : 0;
    const radius = p.r + offset * nr - tuck;
    const y = p.y + offset * ny - backDropCm * backness(theta) * v * v - crownDrop * smoothstep(0.9, 1, v);
    return [radius * Math.cos(theta), y, radius * Math.sin(theta)];
  }

  const crownUv: UvFn = (u, v) => {
    const theta = u * TAU;
    const rho = v * profile.length;
    return [0.5 + (rho * Math.cos(theta)) / UV_UNIT_CM, 0.5 + (rho * Math.sin(theta)) / UV_UNIT_CM];
  };
  const crownCentre: Vec3 = [0, profile.H * 0.35, 0];

  const zones: BonnetGeometry["zones"] = {
    outer: wrappedGrid(columns, rows, (u, v) => crownPoint(u * TAU, v, 0, 1), crownUv, (p) => sub(p, crownCentre)),
    lining: wrappedGrid(columns, rows, (u, v) => crownPoint(u * TAU, v, LINING_OFFSET_CM, 0.82), crownUv, (p) => sub(crownCentre, p)),
  };

  const front = Math.PI / 2;
  let embroidery: SurfaceAnchor;

  if (banded) {
    const h = c.bandHeightCm;
    const t = BAND_THICKNESS_CM;
    const bandRadius = openingRadius + t / 2 + 0.15;
    const bend = (Math.PI * t) / 2;
    // A closed folded tube: top fold (seam side), outer face, bottom fold, inner face.
    const perimeter = 2 * h + 2 * bend;
    const outerMid = (bend + h / 2) / perimeter;
    const ripples = Math.round(N * 1.1);

    const bandPoint = (theta: number, s: number, rippleScale = 1): Vec3 => {
      const distance = s * perimeter;
      let dr: number;
      let y: number;
      let outerFace = false;
      if (distance <= bend) {
        const angle = distance / (t / 2);
        dr = -(t / 2) * Math.cos(angle);
        y = (t / 2) * Math.sin(angle);
      } else if (distance <= bend + h) {
        const down = distance - bend;
        outerFace = true;
        dr = t / 2 + 0.22 * Math.sin(Math.PI * (down / h));
        y = -down;
      } else if (distance <= 2 * bend + h) {
        const angle = (distance - bend - h) / (t / 2);
        dr = (t / 2) * Math.cos(angle);
        y = -h - (t / 2) * Math.sin(angle);
      } else {
        const up = distance - 2 * bend - h;
        dr = -t / 2 - 0.1 * Math.sin(Math.PI * (up / h));
        y = -h + up;
      }
      // Soft, uneven ruching where the band is gathered on its elastic.
      const phase = ripples * theta + 2.2 * ringNoise(theta, 6, seed + 21, y * 0.25) + 0.08 * y;
      const strength = 0.25 + 1.05 * (ringNoise(theta, ripples * 0.25, seed + 22, y * 0.15) * 0.5 + 0.5);
      const ripple = 0.1 * pleat(phase) * strength * (outerFace ? 1 : 0.7) * rippleScale;
      const radius = bandRadius + dr + ripple;
      return [radius * Math.cos(theta), y - backDropCm * backness(theta), radius * Math.sin(theta)];
    };
    const bandCentre = (theta: number): Vec3 => [bandRadius * Math.cos(theta), -h / 2 - backDropCm * backness(theta), bandRadius * Math.sin(theta)];

    zones.band = wrappedGrid(
      Math.round(columns * 1.2),
      quality === "high" ? 48 : 32,
      (u, v) => bandPoint(u * TAU, v),
      (u, v) => [(u * TAU * bandRadius) / UV_UNIT_CM, (v * perimeter) / UV_UNIT_CM],
      (p, u) => sub(p, bandCentre(u * TAU)),
    );
    zones.stitching = stitchRing(TAU * bandRadius, (theta) => bandPoint(theta, (bend + 0.5) / perimeter), bandCentre);
    embroidery = anchorOn(
      bandPoint,
      (theta, s) => bandPoint(theta, s, 0),
      front,
      outerMid,
      (p) => sub(p, bandCentre(front)),
      Math.min(16, TAU * bandRadius * 0.3),
      h * 0.72,
    );
  } else {
    const casingRadius = openingRadius + 0.35;
    const casingY = -0.25;
    const casingPoint = (theta: number, s: number): Vec3 => {
      const angle = s * TAU;
      const ripple = 0.08 * pleat(N * theta + ringNoise(theta, 6, seed + 31));
      const radius = casingRadius + CASING_RADIUS_CM * Math.cos(angle) + ripple;
      return [radius * Math.cos(theta), casingY + CASING_RADIUS_CM * Math.sin(angle) - backDropCm * backness(theta), radius * Math.sin(theta)];
    };
    const casingCentre = (theta: number): Vec3 => [casingRadius * Math.cos(theta), casingY - backDropCm * backness(theta), casingRadius * Math.sin(theta)];
    zones.elastic = wrappedGrid(
      columns,
      quality === "high" ? 16 : 10,
      (u, v) => casingPoint(u * TAU, v),
      (u, v) => [(u * TAU * casingRadius) / UV_UNIT_CM, (v * TAU * CASING_RADIUS_CM) / UV_UNIT_CM],
      (p, u) => sub(p, casingCentre(u * TAU)),
    );

    const W = c.ruffleWidthCm;
    const tilt = (38 * Math.PI) / 180;
    const startRadius = casingRadius + 0.25;
    const flutes = Math.max(10, Math.round(N * 0.32));
    const rufflePoint = (theta: number, s: number): Vec3 => {
      const baseRadius = startRadius + s * W * Math.cos(tilt);
      const baseY = -0.5 - s * W * Math.sin(tilt) - 0.25 * W * s * s - backDropCm * backness(theta);
      const wavelength = (TAU * baseRadius) / flutes;
      const amplitude =
        Math.min(0.45 * wavelength, (wavelength * Math.sqrt(c.ruffleFullness - 1)) / Math.PI) * (0.22 + 0.78 * smoothstep(0, 0.7, s));
      const phase = flutes * theta + 1.5 * ringNoise(theta, 3, seed + 41, s) + 0.6 * ringNoise(theta, 9, seed + 42, s * 2);
      const offset = amplitude * pleat(phase) * (0.75 + 0.5 * (ringNoise(theta, flutes * 0.5, seed + 43) * 0.5 + 0.5));
      // Flutes undulate across the frill's own surface (the normal of the tilted strip).
      const radius = baseRadius + offset * Math.sin(tilt);
      return [radius * Math.cos(theta), baseY + offset * Math.cos(tilt), radius * Math.sin(theta)];
    };
    zones.ruffle = wrappedGrid(
      columns,
      quality === "high" ? 28 : 18,
      (u, v) => rufflePoint(u * TAU, v),
      (u, v) => [(u * TAU * (startRadius + v * W)) / UV_UNIT_CM, (v * W) / UV_UNIT_CM],
      () => [0, 1, 0],
    );
    zones.stitching = stitchRing(TAU * startRadius, (theta) => rufflePoint(theta, 0.06), () => [0, -1000, 0]);
    embroidery = anchorOn(
      (theta, v) => crownPoint(theta, v, 0, 1),
      (theta, v) => crownPoint(theta, v, 0, 0),
      front,
      0.6,
      (p) => sub(p, crownCentre),
      13,
      5.5,
    );
  }

  return {
    zones,
    embroidery,
    metrics: { openingCircumferenceCm: headCircumferenceCm, crownWidthCm: 2 * profile.R, heightCm: profile.H },
    bounds: boundsOf(zones),
  };
}

/**
 * Point, normal and "up" direction at (theta, v). The normal comes from the
 * fold-free surface so a single crease can't tilt the whole embroidery.
 */
function anchorOn(
  surface: (theta: number, v: number) => Vec3,
  smoothSurface: (theta: number, v: number) => Vec3,
  theta: number,
  v: number,
  outward: (point: Vec3) => Vec3,
  widthCm: number,
  heightCm: number,
): SurfaceAnchor {
  const e = 1e-3;
  const position = surface(theta, v);
  const du = sub(smoothSurface(theta + e, v), smoothSurface(theta - e, v));
  const dv = sub(smoothSurface(theta, v + e), smoothSurface(theta, v - e));
  let normal = normalize(cross(du, dv));
  if (dot(normal, outward(position)) < 0) normal = [-normal[0], -normal[1], -normal[2]];
  // "Up" is world-up made tangent to the surface.
  const along = normal[1];
  const up = normalize([-normal[0] * along, 1 - normal[1] * along, -normal[2] * along]);
  return { position, normal, up, widthCm, heightCm };
}

/** A row of small raised stitches following a seam. */
function stitchRing(lengthCm: number, along: (theta: number) => Vec3, centre: (theta: number) => Vec3): MeshData {
  const count = Math.max(24, Math.floor(lengthCm / STITCH_PITCH_CM));
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const halfLength = STITCH_LENGTH_CM / 2;
  const halfWidth = 0.035;
  const height = 0.05;

  for (let k = 0; k < count; k += 1) {
    const theta = (k / count) * TAU;
    const p = along(theta);
    const tangent = normalize(sub(along(theta + 1e-3), p));
    const raw = normalize(sub(p, centre(theta)));
    const component = dot(raw, tangent);
    const normal = normalize([raw[0] - tangent[0] * component, raw[1] - tangent[1] * component, raw[2] - tangent[2] * component]);
    const side = normalize(cross(normal, tangent));
    const corner = (a: number, b: number, h: number): Vec3 => [
      p[0] + tangent[0] * a + side[0] * b + normal[0] * h,
      p[1] + tangent[1] * a + side[1] * b + normal[1] * h,
      p[2] + tangent[2] * a + side[2] * b + normal[2] * h,
    ];
    const negate = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]];
    const faces: { n: Vec3; quad: Vec3[] }[] = [
      { n: normal, quad: [corner(-halfLength, -halfWidth, height), corner(halfLength, -halfWidth, height), corner(halfLength, halfWidth, height), corner(-halfLength, halfWidth, height)] },
      { n: side, quad: [corner(-halfLength, halfWidth, 0), corner(-halfLength, halfWidth, height), corner(halfLength, halfWidth, height), corner(halfLength, halfWidth, 0)] },
      { n: negate(side), quad: [corner(-halfLength, -halfWidth, 0), corner(halfLength, -halfWidth, 0), corner(halfLength, -halfWidth, height), corner(-halfLength, -halfWidth, height)] },
      { n: tangent, quad: [corner(halfLength, -halfWidth, 0), corner(halfLength, halfWidth, 0), corner(halfLength, halfWidth, height), corner(halfLength, -halfWidth, height)] },
      { n: negate(tangent), quad: [corner(-halfLength, -halfWidth, 0), corner(-halfLength, -halfWidth, height), corner(-halfLength, halfWidth, height), corner(-halfLength, halfWidth, 0)] },
    ];
    for (const face of faces) {
      const base = positions.length / 3;
      const [a, b, c] = face.quad;
      const flip = dot(cross(sub(b, a), sub(c, a)), face.n) < 0;
      for (const vertex of face.quad) {
        positions.push(...vertex);
        normals.push(...face.n);
      }
      if (flip) indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return {
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    uvs: new Float32Array((positions.length / 3) * 2),
    indices: Uint32Array.from(indices),
    occlusion: new Float32Array(positions.length / 3).fill(1),
  };
}

function boundsOf(zones: BonnetGeometry["zones"]): BonnetGeometry["bounds"] {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const mesh of Object.values(zones)) {
    if (!mesh) continue;
    for (let i = 0; i < mesh.positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis += 1) {
        const value = mesh.positions[i + axis];
        if (value < min[axis]) min[axis] = value;
        if (value > max[axis]) max[axis] = value;
      }
    }
  }
  return { min, max };
}
