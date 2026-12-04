import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { PageIntro } from "@/components/editorial/PageIntro";
import { Reveal } from "@/components/motion/Reveal";
import { getCollections } from "@/lib/catalog/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Collections",
  description: "Bonnet collections — classic satin, personalised with your name, oversized for braids and locs, and bonnets to gift.",
  alternates: { canonical: "/collections" },
};

export default async function CollectionsPage() {
  const collections = await getCollections();

  return (
    <div className="container-luxe pb-24 pt-14 lg:pb-36 lg:pt-20">
      <PageIntro eyebrow="Collections" title="Curated for every ritual" />
      <ul className="mt-14 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:mt-20">
        {collections.map((collection, index) => (
          <li key={collection.slug} className={cn(index % 2 === 1 && "sm:mt-24")}>
            <Reveal delay={(index % 2) * 0.1}>
              <Link href={`/collections/${collection.slug}`} className="group block">
                <div className="relative aspect-[4/5] overflow-hidden bg-champagne">
                  {collection.imageUrl ? (
                    <Image
                      src={collection.imageUrl}
                      alt={`${collection.name} collection`}
                      fill
                      sizes="(min-width: 640px) 48vw, 100vw"
                      loading={index < 2 ? "eager" : "lazy"}
                      className="object-cover transition-transform duration-[1.8s] ease-luxe group-hover:scale-[1.05]"
                    />
                  ) : null}
                </div>
                <div className="mt-5 flex items-end justify-between gap-4">
                  <div>
                    {collection.tagline ? <p className="eyebrow mb-2 text-muted">{collection.tagline}</p> : null}
                    <h2 className="font-serif text-[2.2rem] leading-none">{collection.name}</h2>
                  </div>
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full border border-espresso/30 transition-colors duration-500 group-hover:bg-espresso group-hover:text-cream">
                    <ArrowUpRight size={17} strokeWidth={1.25} aria-hidden="true" />
                  </span>
                </div>
              </Link>
            </Reveal>
          </li>
        ))}
      </ul>
    </div>
  );
}
