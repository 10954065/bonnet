/**
 * Money helpers.
 *
 * All arithmetic is done in integer pesewas (1 GHS = 100 pesewas) to avoid
 * floating point drift. Values are converted at the edges: Prisma Decimal →
 * pesewas when reading, pesewas → fixed-2 string when writing.
 */

export type DecimalLike = { toString(): string } | number | string;

/** Converts a GHS amount (Decimal, number or numeric string) into integer pesewas. */
export function toPesewas(value: DecimalLike | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const raw = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(raw)) {
    throw new Error(`Invalid monetary value: ${String(value)}`);
  }
  return Math.round(raw * 100);
}

/** Converts pesewas into a fixed two-decimal GHS string suitable for Decimal columns. */
export function toDecimalString(pesewas: number): string {
  assertPesewas(pesewas);
  const sign = pesewas < 0 ? "-" : "";
  const abs = Math.abs(pesewas);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function assertPesewas(pesewas: number): void {
  if (!Number.isSafeInteger(pesewas)) {
    throw new Error(`Pesewas must be a safe integer, received ${pesewas}`);
  }
}

const formatters = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${currency}:${compact}`;
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat("en-GH", {
      style: "currency",
      currency,
      minimumFractionDigits: compact ? 0 : 2,
      maximumFractionDigits: 2,
    });
    formatters.set(key, formatter);
  }
  return formatter;
}

/**
 * Formats pesewas for display, e.g. 12000 → "GH₵120.00".
 * `compact` drops ".00" for whole amounts (used on product cards).
 */
export function formatMoney(
  pesewas: number,
  options: { currency?: string; compact?: boolean } = {},
): string {
  const { currency = "GHS", compact = false } = options;
  const useCompact = compact && pesewas % 100 === 0;
  return getFormatter(currency, useCompact).format(pesewas / 100);
}

/** Percentage of `amount` in pesewas, rounded half-up to the nearest pesewa. */
export function percentOf(amountPesewas: number, percent: number): number {
  return Math.round((amountPesewas * percent) / 100);
}
