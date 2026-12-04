/**
 * Exports a bonnet's reference model as a GLB — the starting point for the
 * Blender workflow in docs/3D-MODELS.md (import → match the real bonnet →
 * cloth-simulate / sculpt → export → upload in Admin).
 *
 *   npm run 3d:export -- --out bonnet.glb
 *   npm run 3d:export -- --construction '{"style":"RUFFLE_EDGE"}' --head 58 --meshopt --out ruffle-58.glb
 *
 * Output is in metres (Blender's default unit); meshes and materials are
 * named after the studio's material zones (Outer, Lining, Band, Ruffle,
 * Elastic, Stitching) so an uploaded model is recoloured correctly. Measured
 * fold occlusion is stored as vertex colours (COLOR_0).
 */
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { Document, NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, quantize, reorder } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";

import { DEFAULT_HEAD_CIRCUMFERENCE_CM, parseConstruction } from "../../src/lib/customization/construction";
import { buildBonnet, type MeshData, type ZoneId } from "../../src/lib/customization/geometry";

const CM_TO_M = 0.01;
const ZONE_NAMES: Record<ZoneId, string> = {
  outer: "Outer",
  lining: "Lining",
  band: "Band",
  ruffle: "Ruffle",
  elastic: "Elastic",
  stitching: "Stitching",
};

async function main() {
  const { values } = parseArgs({
    options: {
      construction: { type: "string", default: "{}" },
      head: { type: "string", default: String(DEFAULT_HEAD_CIRCUMFERENCE_CM) },
      out: { type: "string", default: "reference-bonnet.glb" },
      meshopt: { type: "boolean", default: false },
    },
  });

  const construction = parseConstruction(JSON.parse(values.construction));
  const head = Number(values.head);
  if (!Number.isFinite(head) || head < 30 || head > 80) throw new Error("--head must be a head circumference in cm (30–80).");

  const bonnet = buildBonnet(construction, head, "high");
  const doc = new Document();
  doc.getRoot().getAsset().generator = "Mandy Hand Made reference bonnet exporter";
  const buffer = doc.createBuffer();
  const scene = doc.createScene("Bonnet");

  for (const [zone, mesh] of Object.entries(bonnet.zones) as [ZoneId, MeshData][]) {
    const positions = Float32Array.from(mesh.positions, (value) => value * CM_TO_M);
    const colours = new Float32Array(mesh.occlusion.length * 4);
    mesh.occlusion.forEach((value, index) => colours.set([value, value, value, 1], index * 4));
    const material = doc
      .createMaterial(ZONE_NAMES[zone])
      .setBaseColorFactor([0.8, 0.8, 0.8, 1])
      .setRoughnessFactor(zone === "stitching" ? 0.6 : 0.32)
      .setMetallicFactor(0)
      .setDoubleSided(zone === "ruffle");
    const primitive = doc
      .createPrimitive()
      .setAttribute("POSITION", doc.createAccessor().setType("VEC3").setArray(positions).setBuffer(buffer))
      .setAttribute("NORMAL", doc.createAccessor().setType("VEC3").setArray(new Float32Array(mesh.normals)).setBuffer(buffer))
      .setAttribute("TEXCOORD_0", doc.createAccessor().setType("VEC2").setArray(new Float32Array(mesh.uvs)).setBuffer(buffer))
      .setAttribute("COLOR_0", doc.createAccessor().setType("VEC4").setArray(colours).setBuffer(buffer))
      .setIndices(doc.createAccessor().setType("SCALAR").setArray(new Uint32Array(mesh.indices)).setBuffer(buffer))
      .setMaterial(material);
    scene.addChild(doc.createNode(ZONE_NAMES[zone]).setMesh(doc.createMesh(ZONE_NAMES[zone]).addPrimitive(primitive)));
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  if (values.meshopt) {
    await MeshoptEncoder.ready;
    io.registerDependencies({ "meshopt.encoder": MeshoptEncoder });
    await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize(), meshopt({ encoder: MeshoptEncoder }));
  }
  const bytes = await io.writeBinary(doc);
  await writeFile(values.out, bytes);
  console.info(
    `Wrote ${values.out}: ${construction.style.toLowerCase()} bonnet for a ${head} cm head, ${Object.keys(bonnet.zones).length} zones, ${(bytes.byteLength / 1024).toFixed(0)} KB${values.meshopt ? " (meshopt)" : ""}.`,
  );
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
