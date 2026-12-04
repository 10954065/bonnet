"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { fieldErrors, read, type AdminFormState } from "@/lib/admin/form";
import type { Prisma } from "@/generated/prisma/client";
import { TAGS } from "@/lib/cache-tags";
import { SECTION_LABELS, isSectionKey, sectionSchemas } from "@/lib/content/schemas";
import { db } from "@/lib/db";

const MAX_CONTENT_BYTES = 50_000;

/** Saves one homepage / page section after validating it against its schema. */
export async function saveSection(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;

  const key = read(formData, "key");
  if (!isSectionKey(key)) return { status: "error", message: "Unknown section." };
  const raw = read(formData, "content");
  if (raw.length > MAX_CONTENT_BYTES) return { status: "error", message: "This section is too large." };

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { status: "error", message: "The content couldn't be read. Please reload and try again." };
  }
  const parsed = sectionSchemas[key].safeParse(json);
  if (!parsed.success) return { status: "error", message: "Some fields need attention.", fieldErrors: fieldErrors(parsed.error) };

  const sortOrder = z.coerce.number().int().min(0).max(999).catch(0).parse(read(formData, "sortOrder"));
  const isEnabled = read(formData, "isEnabled") === "on";
  const content = parsed.data as Prisma.InputJsonValue;

  await db.homepageSection.upsert({
    where: { key },
    update: { content, isEnabled, sortOrder },
    create: { key, content, isEnabled, sortOrder },
  });
  updateTag(TAGS.content);
  revalidatePath("/admin/content");
  await logActivity({ user: auth.user, action: "content.update", entityType: "HomepageSection", entityId: key, summary: `Updated ${SECTION_LABELS[key]}` });
  return { status: "success", message: `${SECTION_LABELS[key]} published.` };
}
