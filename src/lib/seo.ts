import { brand } from "@/config/brand";

/** Absolute site URL for structured data (falls back to localhost in development). */
export function absoluteUrl(path = "/"): string {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Home", path: "/" }, ...items].map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function organizationJsonLd(settings: {
  storeName: string;
  description: string;
  logoUrl: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  socials: (string | null)[];
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: settings.storeName,
    description: settings.description,
    url: absoluteUrl("/"),
    logo: settings.logoUrl ? (settings.logoUrl.startsWith("http") ? settings.logoUrl : absoluteUrl(settings.logoUrl)) : absoluteUrl("/icons/icon-512.png"),
    sameAs: settings.socials.filter((url): url is string => Boolean(url)),
    contactPoint:
      settings.contactEmail || settings.contactPhone
        ? [
            {
              "@type": "ContactPoint",
              contactType: "customer service",
              email: settings.contactEmail ?? undefined,
              telephone: settings.contactPhone ?? undefined,
              areaServed: brand.country,
            },
          ]
        : undefined,
  };
}

/** WebSite with a search action pointing at the shop search. */
export function websiteJsonLd(storeName: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: storeName,
    url: absoluteUrl("/"),
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${absoluteUrl("/shop")}?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function productJsonLd(product: {
  name: string;
  slug: string;
  description: string;
  sku: string;
  images: string[];
  category: string | null;
  storeName: string;
  variants: { sku: string; name: string; pricePesewas: number; available: number }[];
}): Record<string, unknown> {
  const offers = product.variants.map((variant) => ({
    "@type": "Offer",
    sku: variant.sku,
    name: variant.name,
    price: (variant.pricePesewas / 100).toFixed(2),
    priceCurrency: "GHS",
    availability: variant.available > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    url: absoluteUrl(`/products/${product.slug}`),
    itemCondition: "https://schema.org/NewCondition",
  }));
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description,
    sku: product.sku,
    image: product.images.map((image) => (image.startsWith("http") ? image : absoluteUrl(image))),
    category: product.category ?? undefined,
    brand: { "@type": "Brand", name: product.storeName },
    offers: offers.length === 1 ? offers[0] : offers,
  };
}
