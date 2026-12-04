import { NextResponse, type NextRequest } from "next/server";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { storeMedia } from "@/lib/admin/media-storage";
import { inspectGlb, MAX_MODEL_BYTES } from "@/lib/customization/glb";
import { describeError, logger } from "@/lib/logger";
import { rateLimit } from "@/lib/security/rate-limit";

/** Multipart overhead allowed on top of the file itself. */
const FORM_OVERHEAD_BYTES = 64 * 1024;

/** The request's Origin matches the host it was sent to (behind a proxy, the forwarded host). */
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    // "null" (sandboxed frames) or a malformed header.
    return false;
  }
  const hosts = [request.nextUrl.host, request.headers.get("x-forwarded-host")?.split(",")[0]?.trim()].filter(Boolean);
  return hosts.includes(originHost);
}

function fail(error: string, status: number) {
  return NextResponse.json({ ok: false, error }, { status });
}

/**
 * Uploads a 3D model (GLB) for the customisation studio. A route handler
 * rather than a server action so its larger size limit (20 MB) applies to
 * this endpoint only. Staff only, same-origin only, checked by content.
 */
export async function POST(request: NextRequest) {
  // Same-origin check: the admin page is the only legitimate caller.
  if (!isSameOrigin(request)) return fail("Not allowed.", 403);

  const auth = await staffForAction();
  if (!auth.ok) return fail(auth.state.status === "error" ? auth.state.message : "Not allowed.", 401);

  const limit = await rateLimit({ scope: "admin-model-upload", identifier: auth.user.id, limit: 20, windowSeconds: 600 });
  if (!limit.ok) return fail("Too many uploads. Please wait a few minutes.", 429);

  const declared = Number(request.headers.get("content-length") ?? "");
  if (!Number.isFinite(declared) || declared <= 0) return fail("Choose a .glb file to upload.", 411);
  if (declared > MAX_MODEL_BYTES + FORM_OVERHEAD_BYTES) return fail("3D models must be 20 MB or smaller.", 413);

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return fail("The upload didn't come through. Please try again.", 400);
  }
  if (!(file instanceof File) || file.size === 0) return fail("Choose a .glb file to upload.", 400);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const inspection = inspectGlb(bytes);
  if (!inspection.ok) return fail(inspection.error, 422);

  try {
    const stored = await storeMedia(bytes, { ext: "glb", mime: "model/gltf-binary", kind: "raw" });
    if (!stored.ok) return fail(stored.error, 503);
    await logActivity({
      user: auth.user,
      action: "media.upload-model",
      entityType: "Media",
      summary: stored.url,
      metadata: { bytes: file.size, meshes: inspection.meshNames.length },
    });
    return NextResponse.json({ ok: true, url: stored.url, meshNames: inspection.meshNames, materialNames: inspection.materialNames });
  } catch (error) {
    logger.error("Model upload failed", describeError(error));
    return fail("The upload didn't go through. Please try again.", 502);
  }
}
