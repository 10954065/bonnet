/**
 * Development sample set-up for the 3D customisation studio.
 *
 * Creates a studio for the two sample bonnets only when they have none, so
 * an admin's edits are never overwritten. Everything here is SAMPLE DATA:
 * the size measurements are common head-circumference ranges used as
 * placeholders — Mandy Hand Made must replace them with the real
 * measurements of her bonnets (Admin → Products → 3D studio).
 */
import type { Prisma, PrismaClient } from "../src/generated/prisma/client";

const SAMPLE_FIT = "Sample measurements — to be replaced with the maker's own.";

type OptionSeed = {
  kind: "SIZE" | "LINING" | "PATTERN" | "EXTRA";
  code: string;
  label: string;
  priceDelta?: number;
  hex?: string;
  description?: string;
  data?: Prisma.InputJsonObject;
};

const SIZES: OptionSeed[] = [
  { kind: "SIZE", code: "s", label: "Small", data: { headMinCm: 52, headMaxCm: 54, fit: SAMPLE_FIT } },
  { kind: "SIZE", code: "m", label: "Medium", data: { headMinCm: 55, headMaxCm: 57, fit: SAMPLE_FIT } },
  { kind: "SIZE", code: "l", label: "Large", priceDelta: 10, data: { headMinCm: 58, headMaxCm: 60, fit: SAMPLE_FIT } },
  { kind: "SIZE", code: "xl", label: "Extra large", priceDelta: 20, data: { headMinCm: 61, headMaxCm: 63, fit: SAMPLE_FIT } },
];

const LININGS: OptionSeed[] = [
  { kind: "LINING", code: "ivory", label: "Ivory satin lining", hex: "#EFE7DA" },
  { kind: "LINING", code: "blush", label: "Blush satin lining", hex: "#E3B2AE" },
  { kind: "LINING", code: "noir", label: "Noir satin lining", hex: "#211C1A" },
];

const PATTERNS: OptionSeed[] = [
  { kind: "PATTERN", code: "pearl-dots", label: "Pearl polka dots", priceDelta: 20, hex: "#FBF8F2", data: { style: "dots", scaleCm: 6 } },
  { kind: "PATTERN", code: "leopard", label: "Leopard", priceDelta: 25, hex: "#2A1D14", data: { style: "leopard", scaleCm: 14 } },
  { kind: "PATTERN", code: "rose-floral", label: "Rose floral", priceDelta: 25, hex: "#C2506B", data: { style: "floral", scaleCm: 12 } },
  { kind: "PATTERN", code: "gold-waves", label: "Gold waves", priceDelta: 20, hex: "#C9A35A", data: { style: "abstract", scaleCm: 16 } },
];

const GIFT_BOX: OptionSeed = { kind: "EXTRA", code: "gift-box", label: "Gift box with a handwritten card", priceDelta: 15 };

const STUDIOS: { slug: string; construction: Prisma.InputJsonObject; options: OptionSeed[] }[] = [
  {
    slug: "personalised-name-bonnet",
    construction: { style: "BANDED", fabric: "satin", crownVolume: 1.45, crownHeight: 0.98, gatherCount: 52, gatherDepthCm: 1.1, backDrop: 0.2, bandHeightCm: 5.5, seed: 11 },
    options: [
      ...SIZES,
      ...LININGS,
      ...PATTERNS,
      { kind: "EXTRA", code: "scrunchie", label: "Matching satin scrunchie", priceDelta: 30, description: "Sewn from the same satin." },
      GIFT_BOX,
    ],
  },
  {
    slug: "luxury-satin-bonnet",
    construction: { style: "RUFFLE_EDGE", fabric: "satin", crownVolume: 1.55, crownHeight: 1.05, gatherCount: 64, gatherDepthCm: 1.3, backDrop: 0.18, ruffleWidthCm: 5.5, ruffleFullness: 2, seed: 23 },
    options: [...SIZES.slice(0, 3), ...LININGS.slice(0, 2), PATTERNS[0], PATTERNS[2], GIFT_BOX],
  },
];

export async function seedSampleStudios(prisma: PrismaClient): Promise<number> {
  let created = 0;
  for (const studio of STUDIOS) {
    const product = await prisma.product.findUnique({
      where: { slug: studio.slug },
      select: { id: true, isSample: true, customization: { select: { id: true } } },
    });
    // Only sample products, and only when no studio exists yet.
    if (!product || !product.isSample || product.customization) continue;
    await prisma.productCustomization.create({
      data: {
        productId: product.id,
        status: "PUBLISHED",
        publishedAt: new Date(),
        construction: studio.construction,
        options: {
          create: studio.options.map((option, index) => ({
            kind: option.kind,
            code: option.code,
            label: option.label,
            description: option.description ?? null,
            priceDelta: option.priceDelta ?? 0,
            hex: option.hex ?? null,
            data: option.data ?? {},
            sortOrder: index,
          })),
        },
      },
    });
    created += 1;
  }
  return created;
}
