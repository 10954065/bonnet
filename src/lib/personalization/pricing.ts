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
 * plus the personalisation fee when the line is personalised, plus the
 * studio options (size, lining, pattern, extras) already resolved and priced
 * on the server. `feePesewas` is everything on top of the base price.
 */
export function linePricing(
  product: { price: DecimalLike; personalizationFee: DecimalLike | null },
  variant: { price: DecimalLike | null },
  personalized: boolean,
  optionsPesewas = 0,
): { basePesewas: number; feePesewas: number; unitPesewas: number } {
  if (!Number.isSafeInteger(optionsPesewas) || optionsPesewas < 0) throw new Error("Option prices must be whole, non-negative pesewas.");
  const basePesewas = variant.price === null ? toPesewas(product.price) : toPesewas(variant.price);
  const feePesewas = (personalized ? personalizationFeePesewas(product) : 0) + (personalized ? optionsPesewas : 0);
  return { basePesewas, feePesewas, unitPesewas: basePesewas + feePesewas };
}
