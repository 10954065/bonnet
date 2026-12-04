import "server-only";

import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { cloudinaryConfig, isProduction } from "@/lib/env";

/**
 * Where uploaded media is stored: Cloudinary when configured, otherwise
 * /public/uploads during development (production hosting is read-only).
 */

export type StorageResult = { ok: true; url: string } | { ok: false; error: string };

async function uploadToCloudinary(bytes: Uint8Array, mime: string, resourceType: "image" | "raw", filename: string): Promise<string> {
  const config = cloudinaryConfig();
  if (!config) throw new Error("Cloudinary is not configured");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha1").update(`folder=${config.folder}&timestamp=${timestamp}${config.apiSecret}`).digest("hex");

  const form = new FormData();
  form.set("file", new Blob([Buffer.from(bytes)], { type: mime }), filename);
  form.set("api_key", config.apiKey);
  form.set("timestamp", timestamp);
  form.set("folder", config.folder);
  form.set("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(60_000),
  });
  const body = (await response.json().catch(() => null)) as { secure_url?: unknown; error?: { message?: string } } | null;
  if (!response.ok || typeof body?.secure_url !== "string") {
    throw new Error(body?.error?.message ?? `Cloudinary upload failed (${response.status})`);
  }
  return body.secure_url;
}

async function saveLocally(bytes: Uint8Array, ext: string): Promise<string> {
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return `/uploads/${name}`;
}

/** Stores an already-validated file. `kind` picks Cloudinary's image or raw (e.g. GLB) storage. */
export async function storeMedia(bytes: Uint8Array, file: { ext: string; mime: string; kind: "image" | "raw" }): Promise<StorageResult> {
  if (cloudinaryConfig()) {
    return { ok: true, url: await uploadToCloudinary(bytes, file.mime, file.kind, `upload.${file.ext}`) };
  }
  if (!isProduction()) return { ok: true, url: await saveLocally(bytes, file.ext) };
  return { ok: false, error: "Uploads need Cloudinary. Add the CLOUDINARY_* settings (see docs/IMAGE-REPLACEMENT.md)." };
}
