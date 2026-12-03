import { brand } from "../../config/brand";
import { media } from "../../config/media";
import type { SectionContent, SectionKey } from "./schemas";

/**
 * Default marketing copy. Seeded into the database and used as a safe
 * fallback whenever stored content is missing or invalid.
 */
export const defaultContent: { [K in SectionKey]: SectionContent<K> } = {
  hero: {
    eyebrow: brand.descriptor,
    headlineLines: ["Your beauty.", "Your ritual.", "Your softness."],
    subheading:
      "Thoughtfully curated essentials for your hair, your beauty, and your everyday rituals.",
    primaryCta: { label: "Discover the collection", href: "/shop" },
    secondaryCta: { label: "Our story", href: "/our-story" },
    image: { src: media.hero.src, alt: media.hero.alt },
    focalPoint: "62% 30%",
    mobileFocalPoint: "55% 25%",
  },
  statement: {
    eyebrow: "The ritual",
    quote: "Beauty is found in the rituals we return to.",
    body: "Quiet, considered pieces for the moments you set aside for yourself — at the end of the day, and at the start of the next.",
  },
  featured_collections: {
    eyebrow: "Collections",
    heading: "Curated for every ritual",
    collectionSlugs: ["satin-bonnets", "hair-accessories", "silk-essentials", "beauty-rituals"],
  },
  bestsellers: {
    eyebrow: "Best sellers",
    heading: "The pieces you'll love.",
    subheading: "Everyday essentials, elevated.",
    source: "bestsellers",
    limit: 8,
    cta: { label: "Shop all", href: "/shop" },
  },
  editorial_banner: {
    eyebrow: "The softness edit",
    headline: "Make softness a lifestyle.",
    body: "Satin, silk and the small comforts that turn an evening routine into a ritual worth keeping.",
    cta: { label: "Explore our rituals", href: "/collections/beauty-rituals" },
    image: { src: media.editorialBanner.src, alt: media.editorialBanner.alt },
    focalPoint: "50% 40%",
  },
  personalise_feature: {
    eyebrow: "The personalisation studio",
    heading: "Your name, made by hand.",
    body: "Choose your satin, your lettering and a little motif, and watch your bonnet come to life before we make it — just for you.",
    cta: { label: "Personalise yours", href: "/personalise" },
    exampleNames: ["Ama", "Abena", "Esi", "Adjoa", "Nana"],
  },
  brand_story: {
    eyebrow: "Our story",
    heading: "The little things we do for ourselves matter.",
    paragraphs: [
      `${brand.name} was created around the belief that the little things we do for ourselves matter.`,
      "From the softness of satin to the comfort of your nighttime routine, every detail is an invitation to care for yourself a little more.",
    ],
    cta: { label: "Discover our story", href: "/our-story" },
    image: { src: media.brandStory.src, alt: media.brandStory.alt },
  },
  benefits: {
    eyebrow: `Why ${brand.name}`,
    heading: "Considered in every detail",
    items: [
      {
        title: "Thoughtfully selected essentials",
        body: "A small, edited range — chosen for how it looks, how it feels and how it fits into real routines.",
      },
      {
        title: "Beauty meets function",
        body: "Pieces made to be used every day, with finishes and details that feel special every time.",
      },
      {
        title: "Designed for everyday rituals",
        body: "From night-time hair care to the morning reset, each piece has a place in your routine.",
      },
      {
        title: "Customer-focused service",
        body: "Real people on WhatsApp and email to help with sizing, orders and delivery across Ghana.",
      },
    ],
  },
  social: {
    heading: `The ${brand.name} world`,
    subheading: "Follow our everyday rituals.",
    handle: "@mandyhandmade",
    url: brand.social.instagram,
    images: media.social.map((image) => ({ src: image.src, alt: image.alt, href: null })),
  },
  newsletter: {
    headline: "Stay close to the softness.",
    subheading: "Discover new arrivals, exclusive offers, and little moments of beauty.",
    ctaLabel: "Join the list",
    consentText: `I agree to receive emails from ${brand.name}. You can unsubscribe at any time.`,
    successMessage: "Welcome to the list. Look out for a little something in your inbox.",
  },
  our_story: {
    eyebrow: "Our story",
    heading: "Care, made into a ritual.",
    intro: `${brand.name} began with a simple idea: the small things we do for ourselves deserve to feel beautiful. A satin bonnet before bed. A silk pillowcase. A moment of quiet before the day begins.`,
    image: { src: media.brandStory.src, alt: media.brandStory.alt },
    chapters: [
      {
        heading: "Softness, by design",
        body: "We curate pieces in satin and silk with finishes that feel considered — generous proportions, comfortable bands and colours that sit beautifully together.",
      },
      {
        heading: "Made for real routines",
        body: "Everything we offer is chosen to be used, not saved for best. The everyday is where rituals are made.",
      },
      {
        heading: "Here for you",
        body: "We are a small team based in Ghana. Whether you need help choosing a size or tracking an order, we are a message away.",
      },
    ],
  },
};
