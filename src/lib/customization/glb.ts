/**
 * Checks an uploaded GLB (binary glTF 2.0) before it is stored. Reads only
 * the header and the JSON chunk, so it is cheap and never executes anything.
 * The studio loads models with meshopt support only, so files that need
 * decoders from third-party CDNs (Draco, KTX2/Basis) are refused with advice.
 */

export const MAX_MODEL_BYTES = 20 * 1024 * 1024;

const MAGIC_GLTF = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;

/** Extensions the studio's loader can handle without extra decoders. */
export const SUPPORTED_REQUIRED_EXTENSIONS = new Set([
  "KHR_materials_sheen",
  "KHR_materials_specular",
  "KHR_materials_ior",
  "KHR_materials_clearcoat",
  "KHR_materials_anisotropy",
  "KHR_materials_emissive_strength",
  "KHR_materials_unlit",
  "KHR_texture_transform",
  "KHR_mesh_quantization",
  "EXT_meshopt_compression",
  "EXT_texture_webp",
]);

const EXTENSION_ADVICE: Record<string, string> = {
  KHR_draco_mesh_compression: "This model uses Draco compression. Re-export it with meshopt instead (see docs/3D-MODELS.md).",
  KHR_texture_basisu: "This model uses KTX2 textures. Re-export the textures as WebP, PNG or JPEG (see docs/3D-MODELS.md).",
};

export type GlbInspection =
  | { ok: true; meshNames: string[]; materialNames: string[]; extensions: string[] }
  | { ok: false; error: string };

interface GltfJson {
  asset?: { version?: unknown };
  meshes?: { name?: unknown }[];
  materials?: { name?: unknown }[];
  buffers?: { uri?: unknown }[];
  images?: { uri?: unknown }[];
  extensionsUsed?: unknown;
  extensionsRequired?: unknown;
}

function names(list: { name?: unknown }[] | undefined, prefix: string): string[] {
  return (list ?? []).map((entry, index) => (typeof entry.name === "string" && entry.name ? entry.name : `${prefix} ${index + 1}`));
}

export function inspectGlb(bytes: Uint8Array): GlbInspection {
  if (bytes.byteLength < 20) return { ok: false, error: "That file is too small to be a 3D model." };
  if (bytes.byteLength > MAX_MODEL_BYTES) return { ok: false, error: "3D models must be 20 MB or smaller. Compress it with meshopt (see docs/3D-MODELS.md)." };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== MAGIC_GLTF) return { ok: false, error: "Upload a .glb file (binary glTF)." };
  if (view.getUint32(4, true) !== 2) return { ok: false, error: "Only glTF 2.0 models are supported." };
  if (view.getUint32(8, true) !== bytes.byteLength) return { ok: false, error: "The model file is incomplete or damaged." };

  const jsonLength = view.getUint32(12, true);
  if (view.getUint32(16, true) !== CHUNK_JSON || 20 + jsonLength > bytes.byteLength) return { ok: false, error: "The model file is damaged." };

  let json: GltfJson;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength))) as GltfJson;
  } catch {
    return { ok: false, error: "The model file is damaged." };
  }
  if (typeof json !== "object" || json === null || typeof json.asset?.version !== "string" || !json.asset.version.startsWith("2")) {
    return { ok: false, error: "Only glTF 2.0 models are supported." };
  }
  if (!Array.isArray(json.meshes) || json.meshes.length === 0) return { ok: false, error: "The model has no meshes." };

  // Everything must be inside the .glb — no links to other files or websites.
  const external = [...(json.buffers ?? []), ...(json.images ?? [])].some((entry) => typeof entry.uri === "string" && !entry.uri.startsWith("data:"));
  if (external) return { ok: false, error: "The model refers to separate files. Export it as a single .glb with textures embedded." };

  const required = Array.isArray(json.extensionsRequired) ? json.extensionsRequired.filter((entry): entry is string => typeof entry === "string") : [];
  for (const extension of required) {
    if (!SUPPORTED_REQUIRED_EXTENSIONS.has(extension)) {
      return { ok: false, error: EXTENSION_ADVICE[extension] ?? `The model needs ${extension}, which the studio can't display.` };
    }
  }
  const used = Array.isArray(json.extensionsUsed) ? json.extensionsUsed.filter((entry): entry is string => typeof entry === "string") : [];

  return { ok: true, meshNames: names(json.meshes, "Mesh"), materialNames: names(json.materials, "Material"), extensions: used };
}

/**
 * Where a model may live: uploaded to this site (development) or to Cloudinary.
 * Pass the store's cloud name to accept only models stored in its own Cloudinary account.
 */
export function isAllowedModelUrl(value: string, cloudName?: string | null): boolean {
  if (/^\/uploads\/[\w.-]+\.glb$/.test(value)) return true;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com" || !url.pathname.endsWith(".glb")) return false;
    return !cloudName || url.pathname.startsWith(`/${cloudName}/`);
  } catch {
    return false;
  }
}
