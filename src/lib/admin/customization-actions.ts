"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";

import { logActivity } from "@/lib/admin/activity";
import { staffForAction } from "@/lib/admin/auth";
import { invalid, isAllowedImageUrl, read, type AdminFormState } from "@/lib/admin/form";
import { TAGS } from "@/lib/cache-tags";
import { constructionSchema } from "@/lib/customization/construction";
import { isAllowedModelUrl } from "@/lib/customization/glb";
import { OPTION_KINDS, optionCodeSchema, patternDataSchema, sizeDataSchema } from "@/lib/customization/options";
import { cameraSchema, texturesSchema, zonesSchema } from "@/lib/customization/settings";
import { db } from "@/lib/db";
import { cloudinaryConfig } from "@/lib/env";
import { describeError, logger } from "@/lib/logger";
import { toDecimalString } from "@/lib/money";

const hex = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a 6-digit colour like #2B3F9E.");
const imageUrl = z.string().trim().max(1000).refine(isAllowedImageUrl, "Upload the image, or link it from Cloudinary or Unsplash.");
/** Models must be uploaded here — on Cloudinary, only in this store's own account. */
const isStoreModelUrl = (value: string) => isAllowedModelUrl(value, cloudinaryConfig()?.cloudName);
const modelUrl = z.string().trim().max(1000).refine(isStoreModelUrl, "Upload the .glb file here.");

const optionSchema = z
  .object({
    kind: z.enum(OPTION_KINDS),
    code: optionCodeSchema,
    label: z.string().trim().min(1, "Each option needs a name.").max(80),
    description: z
      .string()
      .trim()
      .max(200)
      .transform((value) => value || null),
    price: z.number().min(0, "Prices can't be negative.").max(100000),
    hex: hex.nullable(),
    isAvailable: z.boolean(),
    data: z.unknown(),
  })
  .transform((option, context) => {
    // Kind-specific details are checked with their own schemas.
    if (option.kind === "SIZE") {
      const size = sizeDataSchema.safeParse(option.data ?? {});
      if (!size.success) {
        context.addIssue({ code: "custom", message: `${option.label}: check the measurements.` });
        return z.NEVER;
      }
      const { headMinCm, headMaxCm, modelUrl: sizeModel } = size.data;
      if (headMinCm !== null && headMaxCm !== null && headMinCm > headMaxCm) {
        context.addIssue({ code: "custom", message: `${option.label}: the smallest head size is larger than the largest.` });
      }
      if (sizeModel && !isStoreModelUrl(sizeModel)) context.addIssue({ code: "custom", message: `${option.label}: upload its model here.` });
      return { ...option, data: size.data };
    }
    if (option.kind === "PATTERN") {
      const pattern = patternDataSchema.safeParse(option.data ?? {});
      if (!pattern.success) {
        context.addIssue({ code: "custom", message: `${option.label}: check the pattern settings.` });
        return z.NEVER;
      }
      if (pattern.data.style === "image" && !(pattern.data.imageUrl && isAllowedImageUrl(pattern.data.imageUrl))) {
        context.addIssue({ code: "custom", message: `${option.label}: upload the print image.` });
      }
      return { ...option, data: pattern.data };
    }
    return { ...option, data: {} };
  });

const payloadSchema = z
  .object({
    status: z.enum(["DRAFT", "PUBLISHED"]),
    construction: constructionSchema,
    modelUrl: modelUrl.nullable(),
    modelBaseCircumferenceCm: z.number().min(30).max(80).nullable(),
    modelVerified: z.boolean(),
    zones: zonesSchema,
    textures: texturesSchema.extend({ normalUrl: imageUrl.nullable(), roughnessUrl: imageUrl.nullable(), aoUrl: imageUrl.nullable() }),
    camera: cameraSchema,
    options: z.array(optionSchema).max(80),
  })
  .superRefine((value, context) => {
    const seen = new Set<string>();
    for (const option of value.options) {
      const key = `${option.kind}:${option.code}`;
      if (seen.has(key)) {
        context.addIssue({ code: "custom", path: ["options"], message: `Two ${option.kind.toLowerCase()} options share the code "${option.code}".` });
      }
      seen.add(key);
    }
  });

export type CustomizationPayload = z.input<typeof payloadSchema>;

export async function saveCustomization(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  const auth = await staffForAction();
  if (!auth.ok) return auth.state;

  const productId = z.string().min(1).max(40).safeParse(read(formData, "productId"));
  if (!productId.success) return { status: "error", message: "Product not found." };
  let raw: unknown;
  try {
    raw = JSON.parse(read(formData, "payload"));
  } catch {
    return { status: "error", message: "The form couldn't be read. Please reload and try again." };
  }
  const parsed = payloadSchema.safeParse(raw);
  if (!parsed.success) {
    const first = parsed.error.issues[0]?.message;
    return invalid(parsed.error, first ? `Please check: ${first}` : undefined);
  }
  const data = parsed.data;

  const product = await db.product.findUnique({ where: { id: productId.data }, select: { id: true, name: true, slug: true, isPersonalizable: true } });
  if (!product) return { status: "error", message: "Product not found." };
  if (data.status === "PUBLISHED" && !product.isPersonalizable) {
    return { status: "error", message: "Turn on “Offer this in the personalisation studio” on the product first, then publish." };
  }

  try {
    await db.$transaction(async (tx) => {
      const existing = await tx.productCustomization.findUnique({ where: { productId: product.id }, select: { id: true, publishedAt: true } });
      const fields = {
        status: data.status,
        construction: data.construction,
        modelUrl: data.modelUrl,
        modelBaseCircumferenceCm: data.modelBaseCircumferenceCm,
        modelVerified: data.modelVerified,
        materialZones: data.zones,
        textures: data.textures,
        camera: data.camera,
        publishedAt: data.status === "PUBLISHED" ? (existing?.publishedAt ?? new Date()) : (existing?.publishedAt ?? null),
      };
      const saved = existing
        ? await tx.productCustomization.update({ where: { id: existing.id }, data: fields })
        : await tx.productCustomization.create({ data: { ...fields, productId: product.id } });

      // Options are matched by kind + code. Removed ones are deleted; orders keep their own snapshot.
      const keep = data.options.map((option) => ({ kind: option.kind, code: option.code }));
      await tx.customizationOption.deleteMany({ where: { customizationId: saved.id, ...(keep.length ? { NOT: { OR: keep } } : {}) } });
      for (const [index, option] of data.options.entries()) {
        const values = {
          label: option.label,
          description: option.description,
          priceDelta: toDecimalString(Math.round(option.price * 100)),
          hex: option.hex,
          data: option.data,
          isAvailable: option.isAvailable,
          sortOrder: index,
        };
        await tx.customizationOption.upsert({
          where: { customizationId_kind_code: { customizationId: saved.id, kind: option.kind, code: option.code } },
          update: values,
          create: { ...values, customizationId: saved.id, kind: option.kind, code: option.code },
        });
      }
    });
  } catch (error) {
    logger.error("saveCustomization failed", describeError(error));
    return { status: "error", message: "The 3D studio set-up couldn't be saved. Please try again." };
  }

  updateTag(TAGS.catalog);
  updateTag(TAGS.product(product.slug));
  revalidatePath(`/admin/products/${product.id}/customization`);
  await logActivity({
    user: auth.user,
    action: "product.customization",
    entityType: "Product",
    entityId: product.id,
    summary: `${data.status === "PUBLISHED" ? "Published" : "Saved a draft of"} the 3D studio for ${product.name} (${data.options.length} options)`,
  });
  return { status: "success", message: data.status === "PUBLISHED" ? "Saved — live in the studio." : "Saved as a draft — not shown to customers." };
}
