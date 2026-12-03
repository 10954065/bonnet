/**
 * Pure pricing engine — the single source of truth for cart and order totals.
 * Works only in integer pesewas. Has no I/O so it is exhaustively unit tested,
 * and the server always recomputes totals with it (client values are never trusted).
 */

export interface PricedLine {
  unitPricePesewas: number;
  quantity: number;
}

export interface DiscountRule {
  code: string;
  type: "PERCENTAGE" | "FIXED";
  /** Percentage (e.g. 10 for 10%) or a fixed amount in pesewas. */
  value: number;
  minSubtotalPesewas: number | null;
}

export interface TaxRule {
  enabled: boolean;
  ratePercent: number;
  /** When true, prices already include tax and the tax figure is informational. */
  inclusive: boolean;
}

export interface TotalsInput {
  lines: PricedLine[];
  discount: DiscountRule | null;
  /** Fee for the selected delivery option, before any free-delivery threshold. */
  deliveryFeePesewas: number;
  freeDeliveryThresholdPesewas: number | null;
  tax: TaxRule;
}

export interface Totals {
  subtotalPesewas: number;
  discountPesewas: number;
  deliveryFeePesewas: number;
  taxPesewas: number;
  totalPesewas: number;
  freeDeliveryApplied: boolean;
  taxInclusive: boolean;
}

export const NO_TAX: TaxRule = { enabled: false, ratePercent: 0, inclusive: true };

function assertInt(value: number, name: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error(`${name} must be a non-negative integer, received ${value}`);
  }
}

export function lineTotal(line: PricedLine): number {
  assertInt(line.unitPricePesewas, "unitPricePesewas");
  assertInt(line.quantity, "quantity");
  return line.unitPricePesewas * line.quantity;
}

export function subtotalOf(lines: PricedLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

/** Discount amount for a subtotal. Never exceeds the subtotal; zero when the minimum is not met. */
export function calculateDiscount(rule: DiscountRule | null, subtotalPesewas: number): number {
  if (!rule || subtotalPesewas <= 0) return 0;
  if (rule.minSubtotalPesewas !== null && subtotalPesewas < rule.minSubtotalPesewas) return 0;
  const raw =
    rule.type === "PERCENTAGE"
      ? Math.round((subtotalPesewas * Math.min(Math.max(rule.value, 0), 100)) / 100)
      : Math.max(0, Math.round(rule.value));
  return Math.min(raw, subtotalPesewas);
}

export function computeTotals(input: TotalsInput): Totals {
  assertInt(input.deliveryFeePesewas, "deliveryFeePesewas");

  const subtotalPesewas = subtotalOf(input.lines);
  const discountPesewas = calculateDiscount(input.discount, subtotalPesewas);
  const discounted = subtotalPesewas - discountPesewas;

  const freeDeliveryApplied =
    input.deliveryFeePesewas > 0 &&
    input.freeDeliveryThresholdPesewas !== null &&
    subtotalPesewas > 0 &&
    discounted >= input.freeDeliveryThresholdPesewas;
  const deliveryFeePesewas = freeDeliveryApplied ? 0 : input.deliveryFeePesewas;

  let taxPesewas = 0;
  if (input.tax.enabled && input.tax.ratePercent > 0) {
    taxPesewas = input.tax.inclusive
      ? Math.round((discounted * input.tax.ratePercent) / (100 + input.tax.ratePercent))
      : Math.round((discounted * input.tax.ratePercent) / 100);
  }
  const addedTax = input.tax.enabled && !input.tax.inclusive ? taxPesewas : 0;

  return {
    subtotalPesewas,
    discountPesewas,
    deliveryFeePesewas,
    taxPesewas,
    totalPesewas: discounted + deliveryFeePesewas + addedTax,
    freeDeliveryApplied,
    taxInclusive: input.tax.inclusive,
  };
}

export interface DiscountState {
  isActive: boolean;
  startsAt: Date | null;
  expiresAt: Date | null;
  maxUses: number | null;
  usedCount: number;
  maxUsesPerCustomer: number | null;
  minSubtotalPesewas: number | null;
}

export type EligibilityResult = { ok: true } | { ok: false; reason: string };

/** Whether a discount can be used now. `customerUses` is only known at checkout. */
export function checkDiscountEligibility(
  discount: DiscountState,
  context: { subtotalPesewas: number; now: Date; customerUses?: number; formatMinimum?: (pesewas: number) => string },
): EligibilityResult {
  if (!discount.isActive) return { ok: false, reason: "This code is no longer active." };
  if (discount.startsAt && context.now < discount.startsAt) return { ok: false, reason: "This code isn't active yet." };
  if (discount.expiresAt && context.now > discount.expiresAt) return { ok: false, reason: "This code has expired." };
  if (discount.maxUses !== null && discount.usedCount >= discount.maxUses) {
    return { ok: false, reason: "This code has reached its usage limit." };
  }
  if (
    discount.maxUsesPerCustomer !== null &&
    context.customerUses !== undefined &&
    context.customerUses >= discount.maxUsesPerCustomer
  ) {
    return { ok: false, reason: "You have already used this code." };
  }
  if (discount.minSubtotalPesewas !== null && context.subtotalPesewas < discount.minSubtotalPesewas) {
    const minimum = context.formatMinimum
      ? context.formatMinimum(discount.minSubtotalPesewas)
      : `${(discount.minSubtotalPesewas / 100).toFixed(2)}`;
    return { ok: false, reason: `Spend ${minimum} or more to use this code.` };
  }
  return { ok: true };
}
