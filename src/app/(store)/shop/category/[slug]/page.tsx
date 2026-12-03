import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { JsonLd } from "@/components/seo/JsonLd";
import { ListingSkeleton, ProductListing } from "@/components/shop/ProductListing";
import { ShopShell } from "@/components/shop/ShopShell";
import type { RawSearchParams } from "@/lib/catalog/params";
import { getAllCategories, getCategoryBySlug } from "@/lib/catalog/queries";
import { breadcrumbJsonLd } from "@/lib/seo";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const categories = await getAllCategories();
  // Cache Components requires at least one entry; unknown slugs still render on demand.
  return categories.length > 0 ? categories.map((category) => ({ slug: category.slug })) : [{ slug: "all" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found", robots: { index: false } };
  return {
    title: category.seoTitle ?? category.name,
    description: category.seoDescription ?? category.description ?? undefined,
    alternates: { canonical: `/shop/category/${category.slug}` },
  };
}

async function CategoryContent({ params, searchParams }: { params: Params; searchParams: Promise<RawSearchParams> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const path = `/shop/category/${category.slug}`;
  return (
    <ShopShell
      eyebrow={category.parent ? category.parent.name : "Category"}
      title={category.name}
      intro={category.description}
      activeHref={category.parent ? `/shop/category/${category.parent.slug}` : path}
    >
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Shop", path: "/shop" },
          ...(category.parent ? [{ name: category.parent.name, path: `/shop/category/${category.parent.slug}` }] : []),
          { name: category.name, path },
        ])}
      />
      {category.children.length > 0 ? (
        <ul className="mb-6 flex flex-wrap gap-2">
          {category.children.map((child) => (
            <li key={child.slug}>
              <Link href={`/shop/category/${child.slug}`} className="flex h-9 items-center border border-espresso/20 px-4 text-xs hover:border-espresso">
                {child.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      <Suspense fallback={<ListingSkeleton />}>
        <ProductListing basePath={path} base={{ category: category.slug }} searchParams={searchParams} />
      </Suspense>
    </ShopShell>
  );
}

export default function CategoryPage({ params, searchParams }: { params: Params; searchParams: Promise<RawSearchParams> }) {
  return (
    <Suspense
      fallback={
        <div className="container-luxe pb-24 pt-14 lg:pt-20">
          <div className="skeleton h-16 w-2/3 max-w-xl" />
          <div className="mt-16">
            <ListingSkeleton />
          </div>
        </div>
      }
    >
      <CategoryContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
