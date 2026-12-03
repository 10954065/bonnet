import { ShieldCheck, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { Reveal } from "@/components/motion/Reveal";
import { ProductDetails } from "@/components/product/ProductDetails";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductPurchase } from "@/components/product/ProductPurchase";
import { RecentlyViewed } from "@/components/product/RecentlyViewed";
import { ProductGrid } from "@/components/products/ProductGrid";
import { JsonLd } from "@/components/seo/JsonLd";
import { WhatsAppIcon } from "@/components/ui/icons";
import { getProductBySlug, getProductSitemapEntries, getRelatedProducts } from "@/lib/catalog/queries";
import { getDeliveryZones, getStoreSettings } from "@/lib/content/queries";
import { formatMoney } from "@/lib/money";
import { breadcrumbJsonLd, productJsonLd } from "@/lib/seo";
import { enumLabel, whatsappLink } from "@/lib/utils";

type Params = Promise<{ slug: string }>;

export async function generateStaticParams() {
  const entries = await getProductSitemapEntries();
  // Cache Components requires at least one entry; unknown slugs still render on demand.
  return entries.length > 0 ? entries.map((entry) => ({ slug: entry.slug })) : [{ slug: "unavailable" }];
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found", robots: { index: false } };
  const description = product.seoDescription ?? product.shortDescription ?? product.description.slice(0, 160);
  return {
    title: product.seoTitle ?? product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      type: "website",
      title: product.name,
      description,
      images: product.images.slice(0, 1).map((image) => ({ url: image.url, alt: image.alt })),
    },
    twitter: { card: "summary_large_image", title: product.name, description },
  };
}

async function ProductContent({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, settings, zones] = await Promise.all([
    getRelatedProducts(product.id, product.category?.slug ?? null, product.collections.map((collection) => collection.slug)),
    getStoreSettings(),
    getDeliveryZones(),
  ]);

  const lowestFee = zones.length > 0 ? Math.min(...zones.map((zone) => zone.feePesewas)) : null;
  const deliveryNote = [
    lowestFee !== null
      ? `Delivery across Ghana from ${formatMoney(lowestFee, { compact: true })}, calculated at checkout.`
      : "Delivery is calculated at checkout.",
    settings.freeDeliveryThresholdPesewas
      ? `Complimentary delivery on orders over ${formatMoney(settings.freeDeliveryThresholdPesewas, { compact: true })}.`
      : "",
    settings.pickupEnabled ? "Free pickup is available." : "",
  ]
    .filter(Boolean)
    .join(" ");
  const whatsapp = whatsappLink(settings.whatsappNumber, `Hello ${settings.storeName}, I have a question about the ${product.name}.`);

  const crumbs = [
    { name: "Shop", path: "/shop" },
    ...(product.category ? [{ name: product.category.name, path: `/shop/category/${product.category.slug}` }] : []),
    { name: product.name, path: `/products/${product.slug}` },
  ];

  return (
    <>
      <JsonLd
        data={productJsonLd({
          name: product.name,
          slug: product.slug,
          description: product.shortDescription ?? product.description,
          sku: product.sku,
          images: product.images.map((image) => image.url),
          category: product.category?.name ?? null,
          storeName: settings.storeName,
          variants: product.variants,
        })}
      />
      <JsonLd data={breadcrumbJsonLd(crumbs)} />

      <div className="container-luxe pb-20 pt-6 lg:pb-32 lg:pt-10">
        <nav aria-label="Breadcrumb" className="mb-6 hidden lg:block">
          <ol className="flex items-center gap-2 text-xs text-muted">
            <li>
              <Link href="/" className="hover:text-espresso">
                Home
              </Link>
            </li>
            {crumbs.map((crumb, index) => (
              <li key={crumb.path} className="flex items-center gap-2">
                <span aria-hidden="true">/</span>
                {index === crumbs.length - 1 ? (
                  <span aria-current="page" className="text-espresso">
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={crumb.path} className="hover:text-espresso">
                    {crumb.name}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </nav>

        <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
          <div className="-mx-4 sm:mx-0 lg:col-span-7">
            <ProductGallery images={product.images} productName={product.name} />
          </div>

          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              {product.badge ? <p className="eyebrow mb-4 text-gold-deep">{enumLabel(product.badge)}</p> : null}
              <h1 className="font-serif text-[clamp(2.2rem,1.6rem+2.2vw,3.5rem)] font-light leading-[1.02]">{product.name}</h1>
              {product.shortDescription ? (
                <p className="mt-4 text-[0.98rem] leading-relaxed text-espresso/80">{product.shortDescription}</p>
              ) : null}

              <div className="mt-8">
                <ProductPurchase product={product} />
              </div>

              <ul className="mt-8 space-y-3 text-sm text-espresso/80">
                <li className="flex items-center gap-3">
                  <Truck size={17} strokeWidth={1.25} aria-hidden="true" className="text-gold-deep" />
                  Delivery across Ghana
                </li>
                <li className="flex items-center gap-3">
                  <ShieldCheck size={17} strokeWidth={1.25} aria-hidden="true" className="text-gold-deep" />
                  Secure checkout with Paystack
                </li>
                {whatsapp ? (
                  <li className="flex items-center gap-3">
                    <WhatsAppIcon size={17} className="text-gold-deep" />
                    <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="link-underline">
                      Questions? Chat with us on WhatsApp
                    </a>
                  </li>
                ) : null}
              </ul>

              <div className="mt-10">
                <ProductDetails product={product} deliveryNote={deliveryNote} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="container-luxe pb-24 lg:pb-32">
          <Reveal>
            <h2 id="related-heading" className="font-serif text-title font-light">
              You may also love
            </h2>
          </Reveal>
          <ProductGrid products={related} className="mt-10" />
        </section>
      ) : null}

      <RecentlyViewed currentSlug={product.slug} />
    </>
  );
}

function ProductSkeleton() {
  return (
    <div className="container-luxe grid gap-10 pb-20 pt-6 lg:grid-cols-12 lg:gap-14 lg:pt-16" aria-busy="true">
      <div className="skeleton aspect-[4/5] lg:col-span-7" />
      <div className="space-y-5 lg:col-span-5">
        <div className="skeleton h-12 w-3/4" />
        <div className="skeleton h-5 w-1/4" />
        <div className="skeleton h-24 w-full" />
        <div className="skeleton h-12 w-full" />
      </div>
    </div>
  );
}

export default function ProductPage({ params }: { params: Params }) {
  return (
    <Suspense fallback={<ProductSkeleton />}>
      <ProductContent params={params} />
    </Suspense>
  );
}
