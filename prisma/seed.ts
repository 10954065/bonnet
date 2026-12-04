/**
 * Database seed.
 *
 *   npm run db:seed
 *
 * Always seeds (idempotently): store settings, delivery zones, categories,
 * collections and homepage content.
 *
 * Seeds DEVELOPMENT SAMPLE products (flagged `isSample = true`) and a sample
 * discount unless SEED_SAMPLE_DATA=false. Sample products are hidden from the
 * storefront when SHOW_SAMPLE_DATA=false and can be removed with
 * `npm run db:purge-samples`.
 *
 * Creates an administrator when SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD are set.
 */
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { brand } from "../src/config/brand";
import { media, sampleProductImages as img } from "../src/config/media";
import { GHANA_REGIONS, storeConfig } from "../src/config/store";
import { defaultContent } from "../src/lib/content/defaults";
import { HOMEPAGE_SECTION_KEYS, SECTION_KEYS } from "../src/lib/content/schemas";
import { hashPassword } from "../src/lib/security/password";
import { PrismaClient, type ProductBadge } from "../src/generated/prisma/client";

import { retireAccessories } from "./retire-accessories";
import { seedSampleStudios } from "./seed-studio";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const seedSamples = process.env.SEED_SAMPLE_DATA !== "false";

// ─── Catalogue structure ─────────────────────────────────────────────────────

const categories = [
  { slug: "bonnets", name: "Bonnets", description: "Satin-lined bonnets for your night-time hair ritual.", sortOrder: 1 },
  { slug: "satin-bonnets", name: "Satin Bonnets", parent: "bonnets", description: "Classic satin bonnets in considered colours.", sortOrder: 2 },
  { slug: "personalised-bonnets", name: "Personalised Bonnets", parent: "bonnets", description: "Bonnets handmade with your name on them.", sortOrder: 3 },
  { slug: "oversized-bonnets", name: "Oversized Bonnets", parent: "bonnets", description: "Generous bonnets with room for braids, locs and volume.", sortOrder: 4 },
] as const;

const collections = [
  { slug: "satin-bonnets", name: "Satin Bonnets", tagline: "The night-time essential", image: media.collections.satinBonnets.src, sortOrder: 1 },
  { slug: "personalised-bonnets", name: "Personalised", tagline: "Made with your name", image: media.collections.personalisedBonnets.src, sortOrder: 2 },
  { slug: "oversized-bonnets", name: "Oversized", tagline: "Room for braids & locs", image: media.collections.oversizedBonnets.src, sortOrder: 3 },
  { slug: "bonnets-to-gift", name: "Bonnets to Gift", tagline: "Made for someone special", image: media.collections.bonnetsToGift.src, sortOrder: 4 },
] as const;

// ─── Development sample products ─────────────────────────────────────────────

interface SampleVariant {
  name: string;
  color?: string;
  colorHex?: string;
  size?: string;
  stock: number;
  price?: number;
}

interface SampleProduct {
  slug: string;
  name: string;
  sku: string;
  category: string;
  collections: string[];
  price: number;
  compareAtPrice?: number;
  badge?: ProductBadge;
  isFeatured?: boolean;
  isBestseller?: boolean;
  /** Offered in the personalisation studio. */
  isPersonalizable?: boolean;
  /** GH₵ added for a name; omit to use the studio default. */
  personalizationFee?: number;
  shortDescription: string;
  description: string;
  details: string;
  careInstructions: string;
  tags: string[];
  images: { url: string; alt: string }[];
  variants: SampleVariant[];
  daysAgo: number;
}

const care = {
  satin: "Hand wash cold with a gentle detergent. Do not wring. Dry flat away from direct sunlight. Cool iron on the reverse if needed.",
  silk: "Hand wash cold or use a delicate cycle in a mesh bag. Dry flat in the shade. Iron on the reverse at a low setting.",
};

const COLORS = {
  champagne: "#D9C3A0",
  black: "#1B1716",
  burgundy: "#5E1F2B",
  rose: "#D9A5A5",
  espresso: "#3B2A23",
  ivory: "#F3ECDF",
  pearl: "#EAE3D6",
  midnight: "#1F2433",
  mocha: "#7A5B49",
  blush: "#E6C3BC",
  gold: "#C6A15B",
  royal: "#2B3F9E",
  emerald: "#1E5B4B",
  lilac: "#B6A2CC",
};

const sampleProducts: SampleProduct[] = [
  {
    slug: "personalised-name-bonnet",
    name: "Personalised Name Bonnet",
    sku: "MHM-BON-NAME",
    category: "personalised-bonnets",
    collections: ["personalised-bonnets", "bonnets-to-gift"],
    price: 190,
    badge: "NEW_ARRIVAL",
    isFeatured: true,
    isBestseller: true,
    isPersonalizable: true,
    personalizationFee: 35,
    shortDescription: "Our ruffled satin bonnet, handmade with your name on the band.",
    description:
      "A gathered satin crown with a soft ruffle and a wide, textured comfort band — finished by hand with the name of your choice. Design yours in the personalisation studio and see it before we make it.",
    details: "Satin crown with a ruffled edge\nWide, stretch comfort band\nYour name in your choice of lettering and colour\nHandmade to order in Ghana",
    careInstructions: care.satin + " Turn inside out to protect the lettering.",
    tags: ["satin", "bonnet", "personalised", "gift"],
    images: [
      { url: img.bonnetTeal, alt: "Model wearing a lustrous satin head covering" },
      { url: img.satinChampagne, alt: "Folds of champagne satin" },
    ],
    variants: [
      { name: "Royal Blue", color: "Royal Blue", colorHex: COLORS.royal, stock: 20 },
      { name: "Champagne", color: "Champagne", colorHex: COLORS.champagne, stock: 18 },
      { name: "Black", color: "Black", colorHex: COLORS.black, stock: 25 },
      { name: "Burgundy", color: "Burgundy", colorHex: COLORS.burgundy, stock: 12 },
      { name: "Emerald", color: "Emerald", colorHex: COLORS.emerald, stock: 10 },
      { name: "Blush", color: "Blush", colorHex: COLORS.blush, stock: 14 },
      { name: "Lilac", color: "Lilac", colorHex: COLORS.lilac, stock: 4 },
    ],
    daysAgo: 3,
  },
  {
    slug: "luxury-satin-bonnet",
    name: "Luxury Satin Bonnet",
    sku: "MHM-BON-001",
    category: "satin-bonnets",
    collections: ["satin-bonnets", "personalised-bonnets", "bonnets-to-gift"],
    price: 180,
    badge: "BESTSELLER",
    isFeatured: true,
    isBestseller: true,
    isPersonalizable: true,
    shortDescription: "A double-layered satin bonnet with a soft, comfortable band.",
    description:
      "Our signature bonnet, finished in a lustrous satin with a soft, wide band that sits comfortably through the night. Roomy enough for most styles, with a clean silhouette you will want to wear.",
    details: "Double-layered satin\nSoft, wide comfort band\nOne size — fits most styles\nReversible finish",
    careInstructions: care.satin,
    tags: ["satin", "bonnet", "night-time"],
    images: [
      { url: img.bonnetTeal, alt: "Model wearing a lustrous satin head covering" },
      { url: img.bonnetBlush, alt: "Model wearing a soft blush head wrap" },
    ],
    variants: [
      { name: "Champagne", color: "Champagne", colorHex: COLORS.champagne, stock: 24 },
      { name: "Black", color: "Black", colorHex: COLORS.black, stock: 30 },
      { name: "Burgundy", color: "Burgundy", colorHex: COLORS.burgundy, stock: 12 },
      { name: "Rose Pink", color: "Rose Pink", colorHex: COLORS.rose, stock: 3 },
    ],
    daysAgo: 60,
  },
  {
    slug: "oversized-reversible-bonnet",
    name: "Oversized Reversible Bonnet",
    sku: "MHM-BON-002",
    category: "oversized-bonnets",
    collections: ["oversized-bonnets"],
    price: 220,
    badge: "NEW_ARRIVAL",
    isFeatured: true,
    shortDescription: "Extra room for braids, locs and volume — reversible in two shades.",
    description:
      "Generously proportioned for long braids, locs and voluminous styles. Two shades in one: wear it espresso-side out or turn it for a lighter look.",
    details: "Reversible satin\nExtra-deep crown\nAdjustable tie band\nAvailable in Standard and XL",
    careInstructions: care.satin,
    tags: ["satin", "bonnet", "oversized", "braids"],
    images: [
      { url: img.wrapStudio, alt: "Studio portrait in a sculptural head wrap" },
      { url: img.wrapStudioAlt, alt: "Profile view of a sculptural head wrap" },
    ],
    variants: [
      { name: "Espresso / Standard", color: "Espresso", colorHex: COLORS.espresso, size: "Standard", stock: 14 },
      { name: "Espresso / XL", color: "Espresso", colorHex: COLORS.espresso, size: "XL", stock: 8, price: 240 },
      { name: "Ivory / Standard", color: "Ivory", colorHex: COLORS.ivory, size: "Standard", stock: 10 },
      { name: "Ivory / XL", color: "Ivory", colorHex: COLORS.ivory, size: "XL", stock: 0, price: 240 },
    ],
    daysAgo: 4,
  },
  {
    slug: "silk-edge-sleep-bonnet",
    name: "Silk Edge Sleep Bonnet",
    sku: "MHM-BON-003",
    category: "satin-bonnets",
    collections: ["satin-bonnets", "bonnets-to-gift"],
    price: 260,
    compareAtPrice: 300,
    badge: "SALE",
    isBestseller: true,
    shortDescription: "A sleek bonnet edged in silk for an elevated finish.",
    description:
      "A streamlined sleep bonnet with a fine silk edge and a smooth satin body. Understated, elegant and made for every night of the week.",
    details: "Satin body with silk edge\nLow-profile silhouette\nElasticated band, fabric-covered",
    careInstructions: care.silk,
    tags: ["silk", "bonnet"],
    images: [
      { url: img.wrapMono, alt: "Black and white portrait with a patterned head wrap" },
      { url: img.wrapBeaded, alt: "Portrait in a beaded head wrap" },
    ],
    variants: [
      { name: "Pearl", color: "Pearl", colorHex: COLORS.pearl, stock: 9 },
      { name: "Midnight", color: "Midnight", colorHex: COLORS.midnight, stock: 11 },
    ],
    daysAgo: 30,
  },
];

// ─── Seed steps ──────────────────────────────────────────────────────────────

async function seedSettings() {
  await prisma.storeSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      storeName: brand.name,
      descriptor: brand.descriptor,
      tagline: brand.tagline,
      description: brand.description,
      logoUrl: brand.logoUrl,
      currency: storeConfig.currency,
      contactEmail: brand.contact.email,
      contactPhone: brand.contact.phone,
      whatsappNumber: brand.contact.whatsapp,
      businessAddress: brand.contact.address,
      instagramUrl: brand.social.instagram,
      tiktokUrl: brand.social.tiktok,
      facebookUrl: brand.social.facebook,
      announcementEnabled: true,
      announcementMessages: [...brand.announcements],
      freeDeliveryThreshold: storeConfig.delivery.freeDeliveryThreshold,
      pickupEnabled: true,
      pickupAddress: "Pickup by appointment — Accra. We will message you with directions.",
    },
  });

  for (const [index, region] of GHANA_REGIONS.entries()) {
    const isLocal = (storeConfig.delivery.localRegions as readonly string[]).includes(region);
    await prisma.deliveryZone.upsert({
      where: { region },
      update: {},
      create: {
        region,
        method: isLocal ? "LOCAL" : "NATIONWIDE",
        fee: isLocal ? storeConfig.delivery.localFee : storeConfig.delivery.nationwideFee,
        etaLabel: isLocal ? storeConfig.delivery.localEta : storeConfig.delivery.nationwideEta,
        sortOrder: index,
      },
    });
  }
}

async function seedContent() {
  for (const key of SECTION_KEYS) {
    const order = HOMEPAGE_SECTION_KEYS.indexOf(key);
    await prisma.homepageSection.upsert({
      where: { key },
      update: {},
      create: { key, content: defaultContent[key], sortOrder: order === -1 ? 100 : order, isEnabled: true },
    });
  }
}

async function seedCatalogueStructure() {
  for (const category of categories) {
    const parentId =
      "parent" in category
        ? (await prisma.category.findUniqueOrThrow({ where: { slug: category.parent } })).id
        : null;
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: {
        slug: category.slug,
        name: category.name,
        description: category.description,
        sortOrder: category.sortOrder,
        parentId,
      },
    });
  }

  for (const collection of collections) {
    await prisma.collection.upsert({
      where: { slug: collection.slug },
      update: {},
      create: {
        slug: collection.slug,
        name: collection.name,
        tagline: collection.tagline,
        imageUrl: collection.image,
        isFeatured: true,
        sortOrder: collection.sortOrder,
      },
    });
  }
}

async function seedSampleProducts() {
  const now = Date.now();
  for (const product of sampleProducts) {
    const category = await prisma.category.findUniqueOrThrow({ where: { slug: product.category } });
    const createdAt = new Date(now - product.daysAgo * 24 * 60 * 60 * 1000);
    const data = {
      name: product.name,
      sku: product.sku,
      shortDescription: product.shortDescription,
      description: product.description,
      details: product.details,
      careInstructions: product.careInstructions,
      categoryId: category.id,
      price: product.price,
      compareAtPrice: product.compareAtPrice ?? null,
      status: "ACTIVE" as const,
      badge: product.badge ?? null,
      isFeatured: product.isFeatured ?? false,
      isBestseller: product.isBestseller ?? false,
      isPersonalizable: product.isPersonalizable ?? false,
      personalizationFee: product.personalizationFee ?? null,
      tags: product.tags,
      isSample: true,
      publishedAt: createdAt,
    };
    const collectionRefs = product.collections.map((slug) => ({ slug }));

    const saved = await prisma.product.upsert({
      where: { slug: product.slug },
      update: { ...data, collections: { set: collectionRefs } },
      create: { ...data, slug: product.slug, createdAt, collections: { connect: collectionRefs } },
    });

    await prisma.productImage.deleteMany({ where: { productId: saved.id } });
    await prisma.productImage.createMany({
      data: product.images.map((image, index) => ({ productId: saved.id, url: image.url, alt: image.alt, sortOrder: index })),
    });

    for (const [index, variant] of product.variants.entries()) {
      const sku = `${product.sku}-${String(index + 1).padStart(2, "0")}`;
      const variantData = {
        name: variant.name,
        color: variant.color ?? null,
        colorHex: variant.colorHex ?? null,
        size: variant.size ?? null,
        price: variant.price ?? null,
        stock: variant.stock,
        sortOrder: index,
        isActive: true,
      };
      await prisma.productVariant.upsert({
        where: { sku },
        update: variantData,
        create: { ...variantData, sku, productId: saved.id },
      });
    }
  }

  await prisma.discount.upsert({
    where: { code: "WELCOME10" },
    update: {},
    create: {
      code: "WELCOME10",
      description: "Sample: 10% off orders over GH₵200 (development only)",
      type: "PERCENTAGE",
      value: 10,
      minSubtotal: 200,
      maxUsesPerCustomer: 1,
    },
  });
}

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    console.info("• Skipping admin user (set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD to create one).");
    return;
  }
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "ADMIN") {
      await prisma.user.update({ where: { email }, data: { role: "ADMIN" } });
    }
    console.info(`• Admin ${email} already exists (password unchanged).`);
    return;
  }
  await prisma.user.create({
    data: {
      email,
      name: "Store Administrator",
      role: "ADMIN",
      passwordHash: await hashPassword(password),
      emailVerifiedAt: new Date(),
    },
  });
  console.info(`• Created admin ${email}.`);
}

async function main() {
  await seedSettings();
  console.info("• Store settings and delivery zones ready.");
  await seedContent();
  console.info("• Homepage content ready.");
  await seedCatalogueStructure();
  console.info("• Categories and collections ready.");
  const retired = await retireAccessories(prisma);
  console.info(
    `• Bonnets only: removed ${retired.deleted} and archived ${retired.archived} accessory product(s), ${retired.categories} old categor(ies), ${retired.collections} old collection(s), ${retired.extras} accessory extra(s); refreshed ${retired.content} content record(s).`,
  );
  if (seedSamples) {
    await seedSampleProducts();
    console.info(`• ${sampleProducts.length} development sample products seeded (isSample = true).`);
    const studios = await seedSampleStudios(prisma);
    console.info(`• ${studios} sample 3D studio set-up(s) created (existing ones left untouched).`);
  } else {
    console.info("• Skipping sample products (SEED_SAMPLE_DATA=false).");
  }
  await seedAdmin();
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
