/**
 * Commerce rules that are code-level defaults. Values that the client should
 * be able to change (delivery fees, free-delivery threshold, tax) live in the
 * database and are editable in /admin/settings — the values here only seed it.
 */
export const storeConfig = {
  currency: "GHS",
  currencySymbol: "GH₵",

  cart: {
    /** Maximum quantity of a single variant per order line. */
    maxQuantityPerLine: 10,
    /** Maximum number of distinct lines in a cart. */
    maxLines: 30,
    /** Guest cart cookie lifetime. */
    cookieMaxAgeDays: 60,
  },

  checkout: {
    /** Stock is held for an unpaid order for this many minutes. */
    reservationMinutes: 45,
    orderNumberPrefix: "AUR",
  },

  catalog: {
    pageSize: 12,
    lowStockThreshold: 5,
    recentlyViewedLimit: 8,
  },

  /** Default delivery pricing, seeded into the DeliveryZone table. */
  delivery: {
    freeDeliveryThreshold: 800,
    localRegions: ["Greater Accra"],
    localFee: 35,
    nationwideFee: 60,
    localEta: "1–2 business days",
    nationwideEta: "2–5 business days",
  },
} as const;

/** The 16 administrative regions of Ghana. */
export const GHANA_REGIONS = [
  "Greater Accra",
  "Ashanti",
  "Central",
  "Eastern",
  "Western",
  "Western North",
  "Volta",
  "Oti",
  "Northern",
  "Savannah",
  "North East",
  "Upper East",
  "Upper West",
  "Bono",
  "Bono East",
  "Ahafo",
] as const;

export type GhanaRegion = (typeof GHANA_REGIONS)[number];
