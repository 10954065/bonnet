import { storeConfig } from "@/config/store";
import { toPesewas, type DecimalLike } from "@/lib/money";

/** The fee for adding a name to a product — the product's own fee, or the studio default. */
export function personalizationFeePesewas(product: { personalizationFee: DecimalLike | null }): number {
  return product.personalizationFee === null
    ? toPesewas(storeConfig.personalization.defaultFee)
    : toPesewas(product.personalizationFee);
}

/**
 * Unit price for a cart or order line: the variant price (or product price),
 * plus the personalisation fee when the line is personalised.
 */
export function linePricing(
  product: { price: DecimalLike; personalizationFee: DecimalLike | null },
  variant: { price: DecimalLike | null },
  personalized: boolean,
): { basePesewas: number; feePesewas: number; unitPesewas: number } {
  const basePesewas = variant.price === null ? toPesewas(product.price) : toPesewas(variant.price);
  const feePesewas = personalized ? personalizationFeePesewas(product) : 0;
  return { basePesewas, feePesewas, unitPesewas: basePesewas + feePesewas };
}
