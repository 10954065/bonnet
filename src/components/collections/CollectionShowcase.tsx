import { ArrowUpRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { SectionHeading } from "@/components/editorial/SectionHeading";
import { Reveal } from "@/components/motion/Reveal";
import { getCollectionsBySlugs } from "@/lib/catalog/queries";
import type { SectionContent } from "@/lib/content/schemas";
import { cn } from "@/lib/utils";

/** Image-led collection tiles in a staggered editorial rhythm (a snap carousel on mobile). */
export async function CollectionShowcase({ content }: { content: SectionContent<"featured_collections"> }) {
  const collections = await getCollectionsBySlugs(content.collectionSlugs);
  if (collections.length === 0) return null;

  return (
    <section aria-labelledby="collections-heading" className="section-pad overflow-hidden bg-sand">
      <div className="container-luxe">
        <SectionHeading id="collections-heading" eyebrow={content.eyebrow} heading={content.heading} />
      </div>

      <div className="container-luxe mt-12 lg:mt-20">
        <ul className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 lg:mx-0 lg:grid lg:grid-cols-4 lg:gap-6 lg:overflow-visible lg:px-0 lg:pb-16">
          {collections.map((collection, index) => (
            <li
              key={collection.slug}
              className={cn("w-[78%] shrink-0 snap-start sm:w-[46%] lg:w-auto", index % 2 === 1 && "lg:translate-y-16")}
            >
              <Reveal delay={index * 0.1}>
                <Link href={`/collections/${collection.slug}`} className="group block">
                  <div className="relative aspect-[3/4] overflow-hidden bg-champagne">
                    {collection.imageUrl ? (
                      <Image
                        src={collection.imageUrl}
                        alt={`${collection.name} collection`}
                        fill
                        sizes="(min-width: 1024px) 24vw, (min-width: 640px) 46vw, 78vw"
                        className="object-cover transition-transform duration-[1.8s] ease-luxe group-hover:scale-[1.06]"
                      />
                    ) : null}
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-night/70 via-night/0 to-night/0" />
                    <span className="absolute left-5 top-5 font-serif text-base italic text-cream/90">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <div className="absolute inset-x-5 bottom-5 text-cream">
                      {collection.tagline ? <p className="eyebrow mb-2 text-[0.6rem] text-cream/80">{collection.tagline}</p> : null}
                      <div className="flex items-end justify-between gap-3">
                        <h3 className="font-serif text-[1.85rem] leading-none lg:text-[2.1rem]">{collection.name}</h3>
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full border border-cream/50 transition-all duration-500 ease-luxe group-hover:border-cream group-hover:bg-cream group-hover:text-espresso">
                          <ArrowUpRight size={16} strokeWidth={1.25} aria-hidden="true" />
                        </span>
                      </div>
                    </div>
                  </div>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
