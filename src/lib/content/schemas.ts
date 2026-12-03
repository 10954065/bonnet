import { z } from "zod";

/**
 * Zod schemas for every editable homepage / marketing block.
 * The `HomepageSection.content` JSON column is validated against these on
 * every write (admin) and every read (storefront), so malformed content can
 * never break the page — invalid content falls back to the defaults.
 */

/** Relative paths ("/shop") or absolute https URLs only — no javascript: etc. */
export const linkHref = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//i.test(v), {
    message: "Use a path starting with / or a full https:// URL",
  });

export const imageSrc = z
  .string()
  .trim()
  .min(1)
  .max(1000)
  .refine((v) => (v.startsWith("/") && !v.startsWith("//")) || /^https:\/\//i.test(v), {
    message: "Use an uploaded image or a full https:// URL",
  });

const text = (max: number) => z.string().trim().max(max);
const requiredText = (max: number) => z.string().trim().min(1).max(max);

export const ctaSchema = z.object({
  label: requiredText(40),
  href: linkHref,
});

export const imageSchema = z.object({
  src: imageSrc,
  alt: requiredText(200),
});

export const heroSchema = z.object({
  eyebrow: text(60),
  headlineLines: z.array(requiredText(60)).min(1).max(4),
  subheading: text(240),
  primaryCta: ctaSchema,
  secondaryCta: ctaSchema.nullable(),
  image: imageSchema,
  /** CSS object-position for desktop, e.g. "70% 30%". */
  focalPoint: z.string().trim().regex(/^\d{1,3}% \d{1,3}%$/).default("50% 50%"),
  mobileFocalPoint: z.string().trim().regex(/^\d{1,3}% \d{1,3}%$/).default("50% 30%"),
});

export const statementSchema = z.object({
  eyebrow: text(60),
  quote: requiredText(200),
  body: text(400),
});

export const featuredCollectionsSchema = z.object({
  eyebrow: text(60),
  heading: requiredText(80),
  /** Collection slugs in display order. Empty → all featured collections. */
  collectionSlugs: z.array(z.string().trim().max(96)).max(8),
});

export const bestsellersSchema = z.object({
  eyebrow: text(60),
  heading: requiredText(80),
  subheading: text(160),
  source: z.enum(["bestsellers", "featured", "newest"]),
  limit: z.number().int().min(4).max(12),
  cta: ctaSchema.nullable(),
});

export const editorialBannerSchema = z.object({
  eyebrow: text(60),
  headline: requiredText(80),
  body: text(300),
  cta: ctaSchema,
  image: imageSchema,
  focalPoint: z.string().trim().regex(/^\d{1,3}% \d{1,3}%$/).default("50% 50%"),
});

export const personaliseFeatureSchema = z.object({
  eyebrow: text(60),
  heading: requiredText(80),
  body: text(400),
  cta: ctaSchema,
  /** Names the preview cycles through. */
  exampleNames: z.array(z.string().trim().min(1).max(12)).min(1).max(6),
});

export const brandStorySchema = z.object({
  eyebrow: text(60),
  heading: requiredText(120),
  paragraphs: z.array(requiredText(800)).min(1).max(4),
  cta: ctaSchema,
  image: imageSchema,
});

export const benefitsSchema = z.object({
  eyebrow: text(60),
  heading: text(120),
  items: z
    .array(z.object({ title: requiredText(60), body: requiredText(240) }))
    .min(2)
    .max(6),
});

export const socialSchema = z.object({
  heading: requiredText(60),
  subheading: text(160),
  handle: text(60),
  url: linkHref.nullable(),
  images: z
    .array(z.object({ src: imageSrc, alt: requiredText(200), href: linkHref.nullable() }))
    .min(3)
    .max(8),
});

export const newsletterSchema = z.object({
  headline: requiredText(80),
  subheading: text(240),
  ctaLabel: requiredText(30),
  consentText: requiredText(300),
  successMessage: requiredText(160),
});

export const ourStorySchema = z.object({
  eyebrow: text(60),
  heading: requiredText(120),
  intro: requiredText(600),
  image: imageSchema,
  chapters: z
    .array(z.object({ heading: requiredText(80), body: requiredText(1200) }))
    .min(1)
    .max(6),
});

export const sectionSchemas = {
  hero: heroSchema,
  statement: statementSchema,
  featured_collections: featuredCollectionsSchema,
  bestsellers: bestsellersSchema,
  editorial_banner: editorialBannerSchema,
  personalise_feature: personaliseFeatureSchema,
  brand_story: brandStorySchema,
  benefits: benefitsSchema,
  social: socialSchema,
  newsletter: newsletterSchema,
  our_story: ourStorySchema,
} as const;

export type SectionKey = keyof typeof sectionSchemas;
export type SectionContent<K extends SectionKey> = z.infer<(typeof sectionSchemas)[K]>;

export const SECTION_KEYS = Object.keys(sectionSchemas) as SectionKey[];

/** Sections rendered on the homepage (in default order). `our_story` has its own page. */
export const HOMEPAGE_SECTION_KEYS: SectionKey[] = [
  "hero",
  "statement",
  "personalise_feature",
  "featured_collections",
  "bestsellers",
  "editorial_banner",
  "brand_story",
  "benefits",
  "social",
  "newsletter",
];

export const SECTION_LABELS: Record<SectionKey, string> = {
  hero: "Hero",
  statement: "Editorial statement",
  featured_collections: "Featured collections",
  bestsellers: "Product showcase",
  editorial_banner: "Editorial banner",
  personalise_feature: "Personalisation studio",
  brand_story: "Brand story",
  benefits: "Benefits",
  social: "Social gallery",
  newsletter: "Newsletter",
  our_story: "Our Story page",
};

export function isSectionKey(value: string): value is SectionKey {
  return Object.prototype.hasOwnProperty.call(sectionSchemas, value);
}
