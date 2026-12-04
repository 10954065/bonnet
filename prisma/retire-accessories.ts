/**
 * Mandy Hand Made sells bonnets only. Earlier versions of the seed created
 * scrunchies, pillowcases, hair accessories, a sleep mask, a gift set and a
 * travel pouch, plus categories, collections and homepage copy for them.
 * This removes all of that from an existing database. It is safe to run any
 * number of times (the seed runs it every time).
 *
 * - Products in the old accessory categories (or with the old sample slugs)
 *   are deleted; any that appear on an order, or that were added in the admin,
 *   are archived instead so order history and your own work stay intact.
 * - The old categories and collections are deleted.
 * - Homepage text and store details that still hold the old default wording
 *   are updated. Anything you have edited yourself is left alone.
 */
import { defaultContent } from "../src/lib/content/defaults";
import type { PrismaClient } from "../src/generated/prisma/client";

const RETIRED_CATEGORY_SLUGS = ["scrunchies", "silk-pillowcases", "hair-accessories", "beauty-essentials", "gift-sets"];
const RETIRED_COLLECTION_SLUGS = ["hair-accessories", "silk-essentials", "beauty-rituals"];
const RETIRED_PRODUCT_SLUGS = [
  "satin-scrunchie-trio",
  "oversized-satin-scrunchie",
  "mulberry-silk-pillowcase",
  "satin-pillowcase-duo",
  "gilded-hair-claw",
  "ritual-comb-and-clip-set",
  "silk-sleep-mask",
  "the-night-ritual-gift-set",
  "satin-travel-pouch",
];
/** Studio extras that were accessories (the sample studios offered a matching scrunchie). */
const RETIRED_EXTRA_CODES = ["scrunchie"];

/** Old default wording → today's default. Only exact, unedited matches are replaced. */
const OLD_TEXT: Record<string, string> = {
  "Handmade Satin Bonnets & Hair Rituals": "Handmade Satin Bonnets",
  "Handmade satin bonnets — personalised with your name — plus silk essentials and hair accessories, made with care in Ghana.":
    "Handmade satin bonnets — personalised with your name — made with care in Ghana.",
  "Thoughtfully curated essentials for your hair, your beauty, and your everyday rituals.": defaultContent.hero.subheading ?? "",
  "Quiet, considered pieces for the moments you set aside for yourself — at the end of the day, and at the start of the next.":
    defaultContent.statement.body ?? "",
  "Curated for every ritual": defaultContent.featured_collections.heading,
  "Everyday essentials, elevated.": defaultContent.bestsellers.subheading ?? "",
  "Satin, silk and the small comforts that turn an evening routine into a ritual worth keeping.": defaultContent.editorial_banner.body ?? "",
  "Explore our rituals": defaultContent.editorial_banner.cta.label,
  "/collections/beauty-rituals": defaultContent.editorial_banner.cta.href,
  "From the softness of satin to the comfort of your nighttime routine, every detail is an invitation to care for yourself a little more.":
    defaultContent.brand_story.paragraphs[1] ?? "",
  "Thoughtfully selected essentials": defaultContent.benefits.items[0].title,
  "A small, edited range — chosen for how it looks, how it feels and how it fits into real routines.": defaultContent.benefits.items[0].body,
  "Beauty meets function": defaultContent.benefits.items[1].title,
  "Pieces made to be used every day, with finishes and details that feel special every time.": defaultContent.benefits.items[1].body,
  "Designed for everyday rituals": defaultContent.benefits.items[2].title,
  "From night-time hair care to the morning reset, each piece has a place in your routine.": defaultContent.benefits.items[2].body,
  "Mandy Hand Made began with a simple idea: the small things we do for ourselves deserve to feel beautiful. A satin bonnet before bed. A silk pillowcase. A moment of quiet before the day begins.":
    defaultContent.our_story.intro,
  "We curate pieces in satin and silk with finishes that feel considered — generous proportions, comfortable bands and colours that sit beautifully together.":
    defaultContent.our_story.chapters[0].body,
  "Everything we offer is chosen to be used, not saved for best. The everyday is where rituals are made.": defaultContent.our_story.chapters[1].body,
};

/** Old social-gallery photos of accessories → their bonnet/satin replacements (matched by URL). */
const OLD_IMAGES: Record<string, { src: string; alt: string }> = {
  "https://images.unsplash.com/photo-1777795530508-005312461d00": defaultContent.social.images[0],
  "https://images.unsplash.com/photo-1744177762256-e2594b4894b6": defaultContent.social.images[3],
};

/** Replaces old default strings and photos anywhere in a JSON value; returns the same value when nothing matched. */
function refresh(value: unknown): unknown {
  if (typeof value === "string") return OLD_TEXT[value] || value;
  if (Array.isArray(value)) {
    const next = value.map(refresh);
    return next.some((entry, index) => entry !== value[index]) ? next : value;
  }
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const image = typeof record.src === "string" ? OLD_IMAGES[record.src] : undefined;
    if (image) return { ...record, src: image.src, alt: image.alt };
    let changed = false;
    const next: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(record)) {
      next[key] = refresh(entry);
      if (next[key] !== entry) changed = true;
    }
    return changed ? next : value;
  }
  return value;
}

async function retireProducts(prisma: PrismaClient) {
  const products = await prisma.product.findMany({
    where: { OR: [{ slug: { in: RETIRED_PRODUCT_SLUGS } }, { category: { slug: { in: RETIRED_CATEGORY_SLUGS } } }] },
    select: { id: true, isSample: true, status: true, _count: { select: { orderItems: true } } },
  });
  const removable = products.filter((product) => product.isSample && product._count.orderItems === 0).map((product) => product.id);
  const archive = products.filter((product) => !removable.includes(product.id) && product.status !== "ARCHIVED").map((product) => product.id);

  if (archive.length > 0) {
    await prisma.product.updateMany({ where: { id: { in: archive } }, data: { status: "ARCHIVED", isFeatured: false, isBestseller: false } });
  }
  const deleted = removable.length > 0 ? (await prisma.product.deleteMany({ where: { id: { in: removable } } })).count : 0;
  return { deleted, archived: archive.length };
}

/** Swaps retired collections on the homepage for today's defaults, keeping any the store chose itself. */
function refreshCollectionSlugs(content: unknown): unknown {
  if (!content || typeof content !== "object") return content;
  const record = content as { collectionSlugs?: unknown };
  const slugs = Array.isArray(record.collectionSlugs) ? record.collectionSlugs.filter((slug): slug is string => typeof slug === "string") : [];
  const kept = slugs.filter((slug) => !RETIRED_COLLECTION_SLUGS.includes(slug));
  if (kept.length === slugs.length) return content;
  const added = defaultContent.featured_collections.collectionSlugs.filter((slug) => !kept.includes(slug));
  return { ...record, collectionSlugs: [...kept, ...added].slice(0, 4) };
}

async function refreshContent(prisma: PrismaClient) {
  let updated = 0;
  const sections = await prisma.homepageSection.findMany({ select: { key: true, content: true } });
  for (const section of sections) {
    const refreshed = refresh(section.content);
    const content = section.key === "featured_collections" ? refreshCollectionSlugs(refreshed) : refreshed;
    if (content !== section.content) {
      await prisma.homepageSection.update({ where: { key: section.key }, data: { content: content as object } });
      updated += 1;
    }
  }

  const settings = await prisma.storeSettings.findUnique({ where: { id: "default" }, select: { descriptor: true, description: true } });
  if (settings) {
    const descriptor = settings.descriptor ? (OLD_TEXT[settings.descriptor] ?? settings.descriptor) : settings.descriptor;
    const description = settings.description ? (OLD_TEXT[settings.description] ?? settings.description) : settings.description;
    if (descriptor !== settings.descriptor || description !== settings.description) {
      await prisma.storeSettings.update({ where: { id: "default" }, data: { descriptor, description } });
      updated += 1;
    }
  }
  return updated;
}

export async function retireAccessories(prisma: PrismaClient) {
  const products = await retireProducts(prisma);
  const extras = await prisma.customizationOption.deleteMany({
    where: { kind: "EXTRA", code: { in: RETIRED_EXTRA_CODES }, customization: { product: { isSample: true } } },
  });
  const collections = await prisma.collection.deleteMany({ where: { slug: { in: RETIRED_COLLECTION_SLUGS } } });
  const categories = await prisma.category.deleteMany({ where: { slug: { in: RETIRED_CATEGORY_SLUGS } } });
  const content = await refreshContent(prisma);
  return { ...products, extras: extras.count, collections: collections.count, categories: categories.count, content };
}
