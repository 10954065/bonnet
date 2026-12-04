import { describe, expect, it } from "vitest";

import { DEFAULT_CONSTRUCTION, parseConstruction, type Construction } from "@/lib/customization/construction";
import { buildBonnet, type MeshData } from "@/lib/customization/geometry";

const banded: Construction = { ...DEFAULT_CONSTRUCTION, style: "BANDED" };
const ruffled: Construction = { ...DEFAULT_CONSTRUCTION, style: "RUFFLE_EDGE" };

function assertWellFormed(mesh: MeshData) {
  const vertexCount = mesh.positions.length / 3;
  expect(mesh.normals.length).toBe(mesh.positions.length);
  expect(mesh.uvs.length).toBe(vertexCount * 2);
  expect(mesh.indices.length % 3).toBe(0);
  for (const value of mesh.positions) expect(Number.isFinite(value)).toBe(true);
  for (let i = 0; i < mesh.normals.length; i += 3) {
    const length = Math.hypot(mesh.normals[i], mesh.normals[i + 1], mesh.normals[i + 2]);
    expect(length).toBeCloseTo(1, 3);
  }
  let maxIndex = 0;
  for (const index of mesh.indices) maxIndex = Math.max(maxIndex, index);
  expect(maxIndex).toBeLessThan(vertexCount);
  expect(mesh.occlusion.length).toBe(vertexCount);
  for (const value of mesh.occlusion) expect(value).toBeGreaterThanOrEqual(0.5);
}

/** Radial distance of each crown vertex in a horizontal slice, to measure gathers. */
function radialSpread(mesh: MeshData, yMin: number, yMax: number) {
  const radii: number[] = [];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const y = mesh.positions[i + 1];
    if (y >= yMin && y <= yMax) radii.push(Math.hypot(mesh.positions[i], mesh.positions[i + 2]));
  }
  return Math.max(...radii) - Math.min(...radii);
}

describe("reference bonnet geometry", () => {
  it("builds the zones of each construction style", () => {
    const band = buildBonnet(banded, 56, "low");
    expect(Object.keys(band.zones).sort()).toEqual(["band", "lining", "outer", "stitching"]);
    const ruffle = buildBonnet(ruffled, 56, "low");
    expect(Object.keys(ruffle.zones).sort()).toEqual(["elastic", "lining", "outer", "ruffle", "stitching"]);
    for (const mesh of [...Object.values(band.zones), ...Object.values(ruffle.zones)]) assertWellFormed(mesh!);
  });

  it("is deterministic for the same construction", () => {
    const a = buildBonnet(banded, 56, "low").zones.outer!.positions;
    const b = buildBonnet(banded, 56, "low").zones.outer!.positions;
    expect(a).toEqual(b);
    const reseeded = buildBonnet({ ...banded, seed: 99 }, 56, "low").zones.outer!.positions;
    expect(reseeded).not.toEqual(a);
  });

  it("gathers the fabric hardest where the elastic pulls it in", () => {
    const geometry = buildBonnet({ ...banded, backDrop: 0 }, 56, "low");
    const outer = geometry.zones.outer!;
    const height = geometry.metrics.heightCm;
    const nearOpening = radialSpread(outer, 1, 2);
    // The crown's widest point sits a little below half its height.
    const widest = radialSpread(outer, 0.45 * height, 0.47 * height);
    // Near the opening the surface swings in and out by well over a centimetre…
    expect(nearOpening).toBeGreaterThan(1.2);
    // …and far more than across the full, smooth part of the crown.
    expect(nearOpening).toBeGreaterThan(widest * 1.5);
  });

  it("darkens the inside of folds more than the open crown", () => {
    const outer = buildBonnet(banded, 56, "low").zones.outer!;
    let darkest = 1;
    for (const value of outer.occlusion) darkest = Math.min(darkest, value);
    const mean = outer.occlusion.reduce((sum, value) => sum + value, 0) / outer.occlusion.length;
    expect(darkest).toBeLessThan(0.85);
    expect(mean).toBeGreaterThan(0.9);
  });

  it("points crown normals outwards and lining normals inwards", () => {
    const geometry = buildBonnet(banded, 56, "low");
    const check = (mesh: MeshData, sign: number) => {
      let agree = 0;
      let total = 0;
      for (let i = 0; i < mesh.positions.length; i += 3) {
        const [x, y, z] = [mesh.positions[i], mesh.positions[i + 1], mesh.positions[i + 2]];
        if (y < 3) continue;
        const outward = x * mesh.normals[i] + (y - 4) * mesh.normals[i + 1] + z * mesh.normals[i + 2];
        total += 1;
        if (outward * sign > 0) agree += 1;
      }
      return agree / total;
    };
    expect(check(geometry.zones.outer!, 1)).toBeGreaterThan(0.9);
    expect(check(geometry.zones.lining!, -1)).toBeGreaterThan(0.9);
  });

  it("changes width with size but keeps seams, band and gathers at their real size", () => {
    const small = buildBonnet(banded, 52, "low");
    const large = buildBonnet(banded, 62, "low");
    expect(large.metrics.crownWidthCm).toBeGreaterThan(small.metrics.crownWidthCm * 1.15);
    const bandHeight = (g: typeof small) => {
      const band = g.zones.band!;
      let top = -Infinity;
      let bottom = Infinity;
      for (let i = 0; i < band.positions.length; i += 3) {
        // Front of the band only (the back drops lower by design).
        if (band.positions[i + 2] < 8) continue;
        top = Math.max(top, band.positions[i + 1]);
        bottom = Math.min(bottom, band.positions[i + 1]);
      }
      return top - bottom;
    };
    expect(Math.abs(bandHeight(large) - bandHeight(small))).toBeLessThan(0.3);
    // Same number of gathers → identical vertex layout, different positions.
    expect(large.zones.outer!.positions.length).toBe(small.zones.outer!.positions.length);
  });

  it("places the embroidery on the front, facing forwards", () => {
    for (const construction of [banded, ruffled]) {
      const { embroidery } = buildBonnet(construction, 56, "low");
      expect(embroidery.position[2]).toBeGreaterThan(5);
      expect(embroidery.normal[2]).toBeGreaterThan(0.5);
      expect(embroidery.up[1]).toBeGreaterThan(0.5);
    }
  });

  it("drops the back of the opening below the front", () => {
    const { zones } = buildBonnet({ ...banded, backDrop: 0.3 }, 56, "low");
    const band = zones.band!;
    let frontBottom = Infinity;
    let backBottom = Infinity;
    for (let i = 0; i < band.positions.length; i += 3) {
      const z = band.positions[i + 2];
      if (z > 7) frontBottom = Math.min(frontBottom, band.positions[i + 1]);
      if (z < -7) backBottom = Math.min(backBottom, band.positions[i + 1]);
    }
    expect(frontBottom - backBottom).toBeGreaterThan(2);
  });

  it("falls back to safe defaults for malformed stored construction", () => {
    expect(parseConstruction(null)).toEqual(DEFAULT_CONSTRUCTION);
    expect(parseConstruction({ gatherCount: 5000 })).toEqual(DEFAULT_CONSTRUCTION);
    expect(parseConstruction({ style: "RUFFLE_EDGE" }).style).toBe("RUFFLE_EDGE");
  });
});
