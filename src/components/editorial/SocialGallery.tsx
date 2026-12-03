import Image from "next/image";

import { Reveal } from "@/components/motion/Reveal";
import { InstagramIcon } from "@/components/ui/icons";
import type { SectionContent } from "@/lib/content/schemas";

/** Curated social gallery. Images and links are managed in /admin/content. */
export function SocialGallery({ content }: { content: SectionContent<"social"> }) {
  return (
    <section aria-labelledby="social-heading" className="pb-[clamp(4.5rem,3rem+6vw,10rem)] bg-ivory">
      <div className="container-luxe mb-12 flex flex-col items-center text-center lg:mb-16">
        <Reveal>
          <h2 id="social-heading" className="font-serif text-[clamp(2.2rem,1.4rem+3vw,4.25rem)] font-light uppercase tracking-[0.14em]">
            {content.heading}
          </h2>
        </Reveal>
        {content.subheading ? (
          <Reveal delay={0.1}>
            <p className="mt-4 font-serif text-xl italic text-muted">{content.subheading}</p>
          </Reveal>
        ) : null}
        {content.url ? (
          <Reveal delay={0.15}>
            <a
              href={content.url}
              target="_blank"
              rel="noopener noreferrer"
              className="eyebrow link-underline-static mt-6 inline-flex items-center gap-2"
            >
              <InstagramIcon size={15} />
              {content.handle || "Follow us"}
            </a>
          </Reveal>
        ) : null}
      </div>

      <ul className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-6">
        {content.images.map((image, index) => {
          const href = image.href ?? content.url;
          const tile = (
            <div className="group relative aspect-square overflow-hidden bg-champagne">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                sizes="(min-width: 1024px) 17vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover transition-transform duration-[1.6s] ease-luxe group-hover:scale-[1.06]"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 flex items-center justify-center bg-night/0 text-cream opacity-0 transition-all duration-500 group-hover:bg-night/35 group-hover:opacity-100"
              >
                <InstagramIcon size={26} />
              </span>
            </div>
          );
          return (
            <li key={`${image.src}-${index}`}>
              <Reveal delay={(index % 6) * 0.06} y={16}>
                {href ? (
                  <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${image.alt} — view on social media`}>
                    {tile}
                  </a>
                ) : (
                  tile
                )}
              </Reveal>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
