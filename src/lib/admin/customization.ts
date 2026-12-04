import "server-only";

import type { EditorInitial } from "@/components/admin/customization/types";
import { DEFAULT_CONSTRUCTION, parseConstruction } from "@/lib/customization/construction";
import type { OptionKind } from "@/lib/customization/options";
import { parseCamera, parseTextures, parseZones } from "@/lib/customization/settings";
import { db } from "@/lib/db";
import { toPesewas } from "@/lib/money";

/** Everything the 3D studio editor needs for one product (a fresh default set-up if none exists yet). */
export async function getCustomizationEditorData(productId: string): Promise<EditorInitial | null> {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      isPersonalizable: true,
      variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: { name: true, colorHex: true } },
      customization: { include: { options: { orderBy: [{ kind: "asc" }, { sortOrder: "asc" }] } } },
    },
  });
  if (!product) return null;
  const row = product.customization;
  return {
    productId: product.id,
    productName: product.name,
    productSlug: product.slug,
    productStatus: product.status,
    isPersonalizable: product.isPersonalizable,
    exists: Boolean(row),
    colours: product.variants.map((variant) => ({ name: variant.name, hex: variant.colorHex })),
    status: row?.status ?? "DRAFT",
    construction: row ? parseConstruction(row.construction) : DEFAULT_CONSTRUCTION,
    modelUrl: row?.modelUrl ?? null,
    modelBaseCircumferenceCm: row?.modelBaseCircumferenceCm === null || row?.modelBaseCircumferenceCm === undefined ? null : Number(row.modelBaseCircumferenceCm),
    modelVerified: row?.modelVerified ?? false,
    zones: parseZones(row?.materialZones),
    textures: parseTextures(row?.textures),
    camera: parseCamera(row?.camera),
    options: (row?.options ?? []).map((option) => ({
      key: option.id,
      kind: option.kind as OptionKind,
      code: option.code,
      label: option.label,
      description: option.description ?? "",
      price: toPesewas(option.priceDelta) / 100,
      hex: option.hex,
      isAvailable: option.isAvailable,
      data: typeof option.data === "object" && option.data !== null && !Array.isArray(option.data) ? (option.data as Record<string, unknown>) : {},
    })),
  };
}
