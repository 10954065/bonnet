import type { Personalization } from "@/lib/personalization/options";

/**
 * Builds the shareable studio link for a design, so a design in the bag (or
 * sent by a friend) can be reopened in 3D exactly as it was chosen. Every
 * value is re-validated when the studio page reads it back.
 */
export function studioHref(input: { productSlug: string; variantId?: string | null; personalization?: Partial<Personalization> | null }): string {
  const params = new URLSearchParams();
  params.set("product", input.productSlug);
  if (input.variantId) params.set("colour", input.variantId);
  const p = input.personalization;
  if (p) {
    if (p.name) params.set("name", p.name);
    if (p.font) params.set("font", p.font);
    if (p.thread) params.set("thread", p.thread);
    if (p.band) params.set("band", p.band);
    if (p.motif) params.set("motif", p.motif);
    if (p.options?.size) params.set("size", p.options.size);
    if (p.options?.lining) params.set("lining", p.options.lining);
    if (p.options?.pattern) params.set("pattern", p.options.pattern);
    if (p.options?.extras?.length) params.set("extras", p.options.extras.join(","));
  }
  return `/personalise?${params.toString()}`;
}
