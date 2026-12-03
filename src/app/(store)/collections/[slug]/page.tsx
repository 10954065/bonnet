import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { LineReveal, Reveal } from "@/components/motion/Reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { ListingSkeleton, ProductListing } from "@/components/shop/ProductListing";
import type { RawSearchParams } from "@/lib/catalog/params";
import { getCollectionBySlug, getCollections } from "@/lib/catalog/queries";
import { breadcrumbJsonLd } from "@/lib/seo";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const collections = await getCollections();
  return collections.length > 0 ? collections.map((collection) => ({ slug: collection.slug })) : [{ slug: "all" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const collection = await getCollectionBySlug(slug);
  if (!collection) return { title: "Collection not found", robots: { index: false } };
  return {
    title: collection.seoTitle ?? collection.name,
    description: collection.seoDescription ?? collection.description ?? collection.tagline ?? undefined,
    alternates: { canonical: `/collections/${collection.slug}` },
    openGraph: collection.imageUrl ? { images: [{ url: collection.imageUrl, alt: collection.name }] } : undefined,
  };
}

async function CollectionContent({ params, searchParams }: { params: Params; searchParams: Promise<RawSearchParams> }) {
  const { slug } = await params;
  const collection = await getCollectionBySlug(slug);
  if (!collection) notFound();
  const path = `/collections/${collection.slug}`;

  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Collections", path: "/collections" },
          { name: collection.name, path },
        ])}
      />
      <section className="grain relative -mt-16 flex min-h-[62svh] items-end overflow-hidden bg-night text-cream lg:-mt-[76px] lg:min-h-[70svh]">
        {collection.imageUrl ? (
          <Image src={collection.imageUrl} alt="" fill preload sizes="100vw" className="object-cover opacity-80" />
        ) : null}
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-night/90 via-night/30 to-night/40" />
        <div className="container-luxe relative z-[2] pb-14 pt-32 lg:pb-20">
          {collection.tagline ? (
            <Reveal>
              <p className="eyebrow mb-5 flex items-center gap-4 text-cream/85">
                <span aria-hidden="true" className="h-px w-10 bg-gold" />
                {collection.tagline}
              </p>
            </Reveal>
          ) : null}
          <h1 className="font-serif text-display font-light">
            <LineReveal lines={[collection.name]} immediate delay={0.2} />
          </h1>
          {collection.description ? (
            <Reveal delay={0.3}>
              <p className="mt-6 max-w-lg text-cream/85">{collection.description}</p>
            </Reveal>
          ) : null}
        </div>
      </section>
      <div className="container-luxe pb-24 pt-10 lg:pb-36 lg:pt-14">
        <Suspense fallback={<ListingSkeleton />}>
          <ProductListing basePath={path} base={{ collection: collection.slug }} searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

export default function CollectionPage({ params, searchParams }: { params: Params; searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense fallback={<div className="-mt-16 h-[62svh] bg-night lg:-mt-[76px] lg:h-[70svh]" />}>
      <CollectionContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
