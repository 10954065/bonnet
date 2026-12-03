import { Plus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import type { ProductDetailData } from "@/lib/catalog/types";

function Panel({ title, children, defaultOpen = false }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="group border-b border-line" open={defaultOpen}>
      <summary className="flex cursor-pointer list-none items-center justify-between py-5 [&::-webkit-details-marker]:hidden">
        <span className="eyebrow">{title}</span>
        <Plus size={16} strokeWidth={1.25} aria-hidden="true" className="transition-transform duration-500 group-open:rotate-45" />
      </summary>
      <div className="pb-6 text-[0.95rem] leading-[1.8] text-espresso/85">{children}</div>
    </details>
  );
}

/** Accordion of product information — native <details> so it works without JavaScript. */
export function ProductDetails({ product, deliveryNote }: { product: ProductDetailData; deliveryNote: string }) {
  return (
    <div className="border-t border-line">
      <Panel title="Description" defaultOpen>
        <p className="whitespace-pre-line">{product.description}</p>
      </Panel>
      {product.details.length > 0 ? (
        <Panel title="Details">
          <ul className="space-y-1.5">
            {product.details.map((detail) => (
              <li key={detail} className="flex gap-3">
                <span aria-hidden="true" className="mt-[0.7em] h-px w-3 shrink-0 bg-gold-deep" />
                {detail}
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
      {product.careInstructions ? (
        <Panel title="Care">
          <p>{product.careInstructions}</p>
        </Panel>
      ) : null}
      <Panel title="Delivery">
        <p>{deliveryNote}</p>
        <p className="mt-3">
          <Link href="/shipping" className="link-underline-static">
            Shipping & delivery details
          </Link>
        </p>
      </Panel>
      <Panel title="Returns">
        <p>
          Unused, unwashed items in their original packaging can be returned within 7 days of delivery. Damaged or incorrect
          items are replaced free of charge.
        </p>
        <p className="mt-3">
          <Link href="/returns" className="link-underline-static">
            Returns & exchanges policy
          </Link>
        </p>
      </Panel>
    </div>
  );
}
