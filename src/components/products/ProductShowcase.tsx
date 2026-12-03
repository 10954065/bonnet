import { SectionHeading } from "@/components/editorial/SectionHeading";
import { ButtonLink } from "@/components/ui/Button";
import { getShowcaseProducts } from "@/lib/catalog/queries";
import type { SectionContent } from "@/lib/content/schemas";

import { ProductGrid } from "./ProductGrid";

/** Homepage product showcase — best sellers, featured or newest, set in /admin/content. */
export async function ProductShowcase({ content }: { content: SectionContent<"bestsellers"> }) {
  const products = await getShowcaseProducts(content.source, content.limit);
  if (products.length === 0) return null;

  return (
    <section aria-labelledby="showcase-heading" className="section-pad bg-ivory">
      <div className="container-luxe">
        <SectionHeading
          id="showcase-heading"
          eyebrow={content.eyebrow}
          heading={content.heading}
          subheading={content.subheading}
          action={
            content.cta ? (
              <ButtonLink href={content.cta.href} variant="link">
                {content.cta.label}
              </ButtonLink>
            ) : null
          }
        />
        <ProductGrid products={products} className="mt-12 lg:mt-20" />
      </div>
    </section>
  );
}
