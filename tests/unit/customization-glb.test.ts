import { describe, expect, it } from "vitest";

import { inspectGlb, isAllowedModelUrl } from "@/lib/customization/glb";

/** Builds a minimal GLB around a glTF JSON object. */
function glb(json: unknown, { version = 2, magic = 0x46546c67, lengthDelta = 0 } = {}): Uint8Array {
  let text = JSON.stringify(json);
  while (text.length % 4 !== 0) text += " ";
  const jsonBytes = new TextEncoder().encode(text);
  const total = 12 + 8 + jsonBytes.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, magic, true);
  view.setUint32(4, version, true);
  view.setUint32(8, total + lengthDelta, true);
  view.setUint32(12, jsonBytes.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  return out;
}

const valid = {
  asset: { version: "2.0" },
  meshes: [{ name: "Outer_Crown" }, { name: "Lining" }],
  materials: [{ name: "Satin" }],
  buffers: [{ byteLength: 0 }],
};

describe("GLB upload checks", () => {
  it("accepts a self-contained glTF 2.0 model and lists its parts", () => {
    expect(inspectGlb(glb(valid))).toEqual({ ok: true, meshNames: ["Outer_Crown", "Lining"], materialNames: ["Satin"], extensions: [] });
  });

  it("rejects files that aren't GLB, are truncated or the wrong version", () => {
    expect(inspectGlb(new TextEncoder().encode("<html>not a model</html>")).ok).toBe(false);
    expect(inspectGlb(glb(valid, { magic: 0x12345678 })).ok).toBe(false);
    expect(inspectGlb(glb(valid, { version: 1 })).ok).toBe(false);
    expect(inspectGlb(glb(valid, { lengthDelta: 8 })).ok).toBe(false);
    expect(inspectGlb(glb({ ...valid, meshes: [] })).ok).toBe(false);
  });

  it("refuses models that load other files or websites", () => {
    expect(inspectGlb(glb({ ...valid, buffers: [{ uri: "https://evil.example/data.bin" }] })).ok).toBe(false);
    expect(inspectGlb(glb({ ...valid, images: [{ uri: "texture.png" }] })).ok).toBe(false);
  });

  it("explains how to fix Draco and KTX2 models", () => {
    const draco = inspectGlb(glb({ ...valid, extensionsRequired: ["KHR_draco_mesh_compression"] }));
    expect(draco).toMatchObject({ ok: false, error: expect.stringContaining("meshopt") });
    expect(inspectGlb(glb({ ...valid, extensionsRequired: ["EXT_meshopt_compression"] })).ok).toBe(true);
  });

  it("only allows models stored on this site or Cloudinary", () => {
    expect(isAllowedModelUrl("/uploads/abc-123.glb")).toBe(true);
    expect(isAllowedModelUrl("https://res.cloudinary.com/demo/raw/upload/v1/bonnet.glb")).toBe(true);
    expect(isAllowedModelUrl("/uploads/../secret.glb")).toBe(false);
    expect(isAllowedModelUrl("http://res.cloudinary.com/demo/raw/upload/bonnet.glb")).toBe(false);
    expect(isAllowedModelUrl("https://example.com/bonnet.glb")).toBe(false);
    // With the store's cloud name, other Cloudinary accounts are refused.
    expect(isAllowedModelUrl("https://res.cloudinary.com/mandy/raw/upload/v1/bonnet.glb", "mandy")).toBe(true);
    expect(isAllowedModelUrl("https://res.cloudinary.com/someone-else/raw/upload/v1/bonnet.glb", "mandy")).toBe(false);
  });
});
