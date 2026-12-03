import type { Metadata } from "next";
import Image from "next/image";

import { ImageReveal, LineReveal, Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import { getSection, getStoreSettings } from "@/lib/content/queries";

export async function generateMetadata(): Promise<Metadata> {
  const [{ content }, settings] = await Promise.all([getSection("our_story"), getStoreSettings()]);
  return {
    title: "Our Story",
    description: content.intro.slice(0, 160),
    alternates: { canonical: "/our-story" },
    openGraph: { title: `Our Story | ${settings.storeName}`, images: [{ url: content.image.src, alt: content.image.alt }] },
  };
}

export default async function OurStoryPage() {
  const { content } = await getSection("our_story");

  return (
    <article>
      <section className="container-luxe grid gap-12 pb-20 pt-16 lg:grid-cols-12 lg:items-end lg:gap-8 lg:pb-32 lg:pt-24">
        <div className="lg:col-span-6">
          <Reveal>
            <p className="eyebrow mb-6 flex items-center gap-3 text-muted">
              <span aria-hidden="true" className="h-px w-8 bg-gold" />
              {content.eyebrow}
            </p>
          </Reveal>
          <h1 className="font-serif text-display font-light">
            <LineReveal lines={[content.heading]} immediate delay={0.1} />
          </h1>
          <Reveal delay={0.25}>
            <p className="mt-10 max-w-lg font-serif text-2xl italic leading-snug text-espresso/80">{content.intro}</p>
          </Reveal>
        </div>
        <ImageReveal className="relative aspect-[4/5] overflow-hidden bg-champagne lg:col-span-5 lg:col-start-8">
          <Image
            src={content.image.src}
            alt={content.image.alt}
            fill
            preload
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="object-cover"
          />
        </ImageReveal>
      </section>

      <section aria-label="Chapters" className="bg-champagne">
        <div className="container-luxe section-pad">
          <ol className="grid gap-16 lg:grid-cols-3 lg:gap-12">
            {content.chapters.map((chapter, index) => (
              <li key={chapter.heading}>
                <Reveal delay={index * 0.1} className="border-t border-espresso/25 pt-8">
                  <span className="font-serif text-lg italic text-gold-deep">{String(index + 1).padStart(2, "0")}</span>
                  <h2 className="mt-5 font-serif text-[2rem] leading-tight">{chapter.heading}</h2>
                  <p className="mt-5 text-[0.98rem] leading-[1.85] text-espresso/80">{chapter.body}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="container-luxe section-pad flex flex-col items-center text-center">
        <Reveal>
          <p className="font-serif text-[clamp(2rem,1.2rem+3vw,4rem)] font-light italic leading-tight">Begin your ritual.</p>
        </Reveal>
        <Reveal delay={0.15}>
          <ButtonLink href="/shop" size="lg" className="mt-10">
            Discover the collection
          </ButtonLink>
        </Reveal>
      </section>
    </article>
  );
}
