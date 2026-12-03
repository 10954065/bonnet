import { SORT_OPTIONS, type ProductListParams, type SortKey } from "./types";

export type RawSearchParams = Record<string, string | string[] | undefined>;

const SORT_VALUES = new Set<string>(SORT_OPTIONS.map((option) => option.value));
const MAX_PRICE = 100_000;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function toInt(value: string | undefined, min: number, max: number): number | undefined {
  if (value === undefined || value.trim() === "") return undefined;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.min(Math.max(parsed, min), max);
}

/** Parses and sanitises listing query parameters. Unknown or malformed values are dropped. */
export function parseListParams(raw: RawSearchParams): Omit<ProductListParams, "category" | "collection" | "segment"> {
  const q = first(raw.q)?.trim().slice(0, 80) || undefined;
  const sortRaw = first(raw.sort);
  const sort = sortRaw && SORT_VALUES.has(sortRaw) ? (sortRaw as SortKey) : undefined;
  const colorValues = Array.isArray(raw.color) ? raw.color : raw.color ? raw.color.split(",") : [];
  const colors = [...new Set(colorValues.map((color) => color.trim().slice(0, 40)).filter(Boolean))].slice(0, 12);

  let minPrice = toInt(first(raw.min), 0, MAX_PRICE);
  let maxPrice = toInt(first(raw.max), 0, MAX_PRICE);
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    [minPrice, maxPrice] = [maxPrice, minPrice];
  }

  return {
    q,
    sort,
    minPrice,
    maxPrice,
    colors: colors.length > 0 ? colors : undefined,
    inStockOnly: first(raw.instock) === "1" || undefined,
    page: toInt(first(raw.page), 1, 50),
  };
}

/** Serialises listing state back into a query string (omitting defaults). */
export function buildListQuery(params: Omit<ProductListParams, "category" | "collection" | "segment">): string {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.sort && params.sort !== "featured") query.set("sort", params.sort);
  if (params.minPrice !== undefined) query.set("min", String(params.minPrice));
  if (params.maxPrice !== undefined) query.set("max", String(params.maxPrice));
  for (const color of params.colors ?? []) query.append("color", color);
  if (params.inStockOnly) query.set("instock", "1");
  if (params.page && params.page > 1) query.set("page", String(params.page));
  const value = query.toString();
  return value ? `?${value}` : "";
}
