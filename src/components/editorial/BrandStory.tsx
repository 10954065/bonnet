import Image from "next/image";

import { ImageReveal, Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import type { SectionContent } from "@/lib/content/schemas";

/** Split editorial layout: portrait photograph beside the brand story. */
export function BrandStory({ content }: { content: SectionContent<"brand_story"> }) {
  return (
    <section aria-labelledby="brand-story-heading" className="section-pad bg-champagne">
      <div className="container-luxe grid items-center gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="relative lg:col-span-6">
          <ImageReveal className="relative aspect-[4/5] overflow-hidden bg-sand">
            <Image src={content.image.src} alt={content.image.alt} fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-cover" />
          </ImageReveal>
          <span aria-hidden="true" className="absolute -bottom-6 -right-6 hidden h-40 w-40 border border-gold/60 lg:block" />
        </div>

        <div className="lg:col-span-5 lg:col-start-8">
          <Reveal>
            <p className="eyebrow mb-6 flex items-center gap-3 text-muted">
              <span aria-hidden="true" className="h-px w-8 bg-gold" />
              {content.eyebrow}
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <h2 id="brand-story-heading" className="font-serif text-headline font-light">
              {content.heading}
            </h2>
          </Reveal>
          <div className="mt-8 space-y-5">
            {content.paragraphs.map((paragraph, index) => (
              <Reveal key={paragraph.slice(0, 24)} delay={0.15 + index * 0.08}>
                <p className="text-[0.98rem] leading-[1.8] text-espresso/80">{paragraph}</p>
              </Reveal>
            ))}
          </div>
          <Reveal delay={0.3}>
            <ButtonLink href={content.cta.href} variant="outline" className="mt-10">
              {content.cta.label}
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
