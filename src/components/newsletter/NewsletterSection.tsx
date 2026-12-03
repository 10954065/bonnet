import { Reveal } from "@/components/motion/Reveal";
import type { SectionContent } from "@/lib/content/schemas";

import { NewsletterForm } from "./NewsletterForm";

export function NewsletterSection({ content }: { content: SectionContent<"newsletter"> }) {
  return (
    <section aria-labelledby="newsletter-heading" className="section-pad bg-champagne">
      <div className="container-luxe grid gap-12 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-6">
          <Reveal>
            <h2 id="newsletter-heading" className="font-serif text-headline font-light">
              {content.headline}
            </h2>
          </Reveal>
          {content.subheading ? (
            <Reveal delay={0.1}>
              <p className="mt-6 max-w-md text-[0.98rem] leading-relaxed text-espresso/80">{content.subheading}</p>
            </Reveal>
          ) : null}
        </div>
        <Reveal delay={0.15} className="lg:col-span-5 lg:col-start-8">
          <NewsletterForm ctaLabel={content.ctaLabel} consentText={content.consentText} source="homepage" />
        </Reveal>
      </div>
    </section>
  );
}
