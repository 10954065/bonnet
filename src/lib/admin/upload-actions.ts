"use server";

import { createHash, randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { cloudinaryConfig, isProduction } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { rateLimit } from "@/lib/security/rate-limit";

export type UploadResult = { ok: true; url: string } | { ok: false; error: string };

const MAX_BYTES = 5 * 1024 * 1024;

/** Identifies the image type from its first bytes — never trusts the file name or browser MIME type. */
function sniffImage(bytes: Uint8Array): { ext: string; mime: string } | null {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return { ext: "png", mime: "image/png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (ascii(4, 8) === "ftyp" && ["avif", "avis"].includes(ascii(8, 12))) return { ext: "avif", mime: "image/avif" };
  return null;
}

async function uploadToCloudinary(bytes: Uint8Array, mime: string): Promise<string> {
  const config = cloudinaryConfig();
  if (!config) throw new Error("Cloudinary is not configured");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHash("sha1").update(`folder=${config.folder}&timestamp=${timestamp}${config.apiSecret}`).digest("hex");

  const form = new FormData();
  form.set("file", new Blob([Buffer.from(bytes)], { type: mime }));
  form.set("api_key", config.apiKey);
  form.set("timestamp", timestamp);
  form.set("folder", config.folder);
  form.set("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/upload`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  const body = (await response.json().catch(() => null)) as { secure_url?: unknown; error?: { message?: string } } | null;
  if (!response.ok || typeof body?.secure_url !== "string") {
    throw new Error(body?.error?.message ?? `Cloudinary upload failed (${response.status})`);
  }
  return body.secure_url;
}

/** Development fallback: saves into /public/uploads (gitignored). Production hosting is read-only, so Cloudinary is required there. */
async function saveLocally(bytes: Uint8Array, ext: string): Promise<string> {
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
  const dir = path.join(process.cwd(), "public", "uploads");
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes);
  return `/uploads/${name}`;
}

/** Uploads one product or content image. Staff only; type is checked by content, size capped at 5 MB. */
export async function uploadImage(formData: FormData): Promise<UploadResult> {
  const auth = await staffForAction();
  if (!auth.ok) return { ok: false, error: auth.state.status === "error" ? auth.state.message : "Not allowed." };

  const limit = await rateLimit({ scope: "admin-upload", identifier: auth.user.id, limit: 60, windowSeconds: 600 });
  if (!limit.ok) return { ok: false, error: "Too many uploads. Please wait a few minutes." };

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Choose an image to upload." };
  if (file.size > MAX_BYTES) return { ok: false, error: "Images must be 5 MB or smaller." };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return { ok: false, error: "Use a JPEG, PNG, WebP or AVIF image." };

  try {
    let url: string;
    if (cloudinaryConfig()) url = await uploadToCloudinary(bytes, kind.mime);
    else if (!isProduction()) url = await saveLocally(bytes, kind.ext);
    else return { ok: false, error: "Image uploads need Cloudinary. Add the CLOUDINARY_* settings (see docs/IMAGE-REPLACEMENT.md)." };

    await logActivity({ user: auth.user, action: "media.upload", entityType: "Media", summary: url, metadata: { bytes: file.size, type: kind.mime } });
    return { ok: true, url };
  } catch (error) {
    logger.error("Image upload failed", describeError(error));
    return { ok: false, error: "The upload didn't go through. Please try again." };
  }
}
