import type { ReactNode } from "react";

import { CollectionShowcase } from "@/components/collections/CollectionShowcase";
import { Benefits } from "@/components/editorial/Benefits";
import { BrandStory } from "@/components/editorial/BrandStory";
import { EditorialBanner } from "@/components/editorial/EditorialBanner";
import { SocialGallery } from "@/components/editorial/SocialGallery";
import { Statement } from "@/components/editorial/Statement";
import { Hero } from "@/components/hero/Hero";
import { NewsletterSection } from "@/components/newsletter/NewsletterSection";
import { PersonaliseFeature } from "@/components/personalize/PersonaliseFeature";
import { ProductShowcase } from "@/components/products/ProductShowcase";
import { JsonLd } from "@/components/seo/JsonLd";
import { getSections, getStoreSettings, type SectionMap } from "@/lib/content/queries";
import { HOMEPAGE_SECTION_KEYS, type SectionKey } from "@/lib/content/schemas";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo";

function renderSection(key: SectionKey, sections: SectionMap): ReactNode {
  switch (key) {
    case "hero":
      return <Hero key={key} content={sections.hero.content} />;
    case "statement":
      return <Statement key={key} content={sections.statement.content} />;
    case "featured_collections":
      return <CollectionShowcase key={key} content={sections.featured_collections.content} />;
    case "bestsellers":
      return <ProductShowcase key={key} content={sections.bestsellers.content} />;
    case "editorial_banner":
      return <EditorialBanner key={key} content={sections.editorial_banner.content} />;
    case "personalise_feature":
      return <PersonaliseFeature key={key} content={sections.personalise_feature.content} />;
    case "brand_story":
      return <BrandStory key={key} content={sections.brand_story.content} />;
    case "benefits":
      return <Benefits key={key} content={sections.benefits.content} />;
    case "social":
      return <SocialGallery key={key} content={sections.social.content} />;
    case "newsletter":
      return <NewsletterSection key={key} content={sections.newsletter.content} />;
    default:
      return null;
  }
}

export default async function HomePage() {
  const [sections, settings] = await Promise.all([getSections(), getStoreSettings()]);

  // The hero always leads (the header overlays it); remaining sections follow the admin-defined order.
  const ordered = HOMEPAGE_SECTION_KEYS.filter((key) => key !== "hero" && sections[key].isEnabled).sort(
    (a, b) => sections[a].sortOrder - sections[b].sortOrder,
  );

  return (
    <>
      <JsonLd
        data={organizationJsonLd({
          storeName: settings.storeName,
          description: settings.description,
          logoUrl: settings.logoUrl,
          contactEmail: settings.contactEmail,
          contactPhone: settings.contactPhone,
          socials: [settings.instagramUrl, settings.tiktokUrl, settings.facebookUrl],
        })}
      />
      <JsonLd data={websiteJsonLd(settings.storeName)} />
      {sections.hero.isEnabled ? renderSection("hero", sections) : <div aria-hidden="true" className="-mt-16 h-16 bg-night lg:-mt-[76px] lg:h-[76px]" />}
      {ordered.map((key) => renderSection(key, sections))}
    </>
  );
}
