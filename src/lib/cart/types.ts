/** Client-safe cart shapes. All money values are pesewas computed on the server. */

import type { Personalization } from "@/lib/personalization/options";

export type LineIssue = "unavailable" | "out-of-stock" | "insufficient-stock" | "options-changed";

export interface CartLineView {
  id: string;
  variantId: string;
  productId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  /** Studio choices when the piece is personalised; null for standard items. */
  personalization: Personalization | null;
  personalizationFeePesewas: number;
  /** 3D studio choices (size, lining, pattern, extras) and the design's ID; null when there are none. */
  configuration: { id: string; rows: { label: string; value: string }[] } | null;
  color: string | null;
  colorHex: string | null;
  size: string | null;
  imageUrl: string | null;
  imageAlt: string;
  unitPricePesewas: number;
  compareAtPesewas: number | null;
  quantity: number;
  lineTotalPesewas: number;
  /** Highest quantity the customer may choose right now. */
  maxQuantity: number;
  issue: LineIssue | null;
}

export interface CartView {
  lines: CartLineView[];
  itemCount: number;
  subtotalPesewas: number;
  discount: { code: string; description: string | null; amountPesewas: number } | null;
  discountError: { code: string; message: string } | null;
  freeDeliveryThresholdPesewas: number | null;
  amountToFreeDeliveryPesewas: number | null;
  hasIssues: boolean;
}

export const EMPTY_CART: CartView = {
  lines: [],
  itemCount: 0,
  subtotalPesewas: 0,
  discount: null,
  discountError: null,
  freeDeliveryThresholdPesewas: null,
  amountToFreeDeliveryPesewas: null,
  hasIssues: false,
};

export type CartActionResult = { ok: true; cart: CartView; message?: string } | { ok: false; cart: CartView; error: string };

export interface StorefrontState {
  cart: CartView;
  wishlistProductIds: string[];
  user: { name: string | null; email: string } | null;
}

export const LINE_ISSUE_MESSAGES: Record<LineIssue, string> = {
  unavailable: "No longer available",
  "out-of-stock": "Sold out",
  "insufficient-stock": "Only a few left — please reduce the quantity",
  "options-changed": "An option you chose has changed — please re-create this design",
};
