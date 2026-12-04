"use server";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { storeMedia } from "@/lib/admin/media-storage";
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
    const stored = await storeMedia(bytes, { ext: kind.ext, mime: kind.mime, kind: "image" });
    if (!stored.ok) return stored;
    const { url } = stored;

    await logActivity({ user: auth.user, action: "media.upload", entityType: "Media", summary: url, metadata: { bytes: file.size, type: kind.mime } });
    return { ok: true, url };
  } catch (error) {
    logger.error("Image upload failed", describeError(error));
    return { ok: false, error: "The upload didn't go through. Please try again." };
  }
}
