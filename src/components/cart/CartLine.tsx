"use client";

import Image from "next/image";
import Link from "next/link";

import { LINE_ISSUE_MESSAGES, type CartLineView } from "@/lib/cart/types";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

import { QuantityStepper } from "./QuantityStepper";
import { useStorefront } from "./StorefrontProvider";

export function CartLine({ line, onNavigate, size = "sm" }: { line: CartLineView; onNavigate?: () => void; size?: "sm" | "md" }) {
  const { updateItem, removeItem, pending } = useStorefront();
  const href = `/products/${line.productSlug}`;
  const blocked = line.issue === "unavailable" || line.issue === "out-of-stock";

  return (
    <li data-testid="cart-line" className={cn("flex gap-4 py-5", blocked && "opacity-70")}>
      <Link href={href} onClick={onNavigate} className={cn("relative shrink-0 overflow-hidden bg-sand", size === "sm" ? "h-28 w-22" : "h-36 w-28")}>
        {line.imageUrl ? <Image src={line.imageUrl} alt={line.imageAlt} fill sizes="120px" className="object-cover" /> : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={href} onClick={onNavigate} className="font-serif text-lg leading-tight hover:text-gold-deep">
              {line.productName}
            </Link>
            <p className="mt-1 text-xs text-muted">{line.variantName}</p>
          </div>
          <p className="shrink-0 text-sm tabular-nums">{formatMoney(line.lineTotalPesewas)}</p>
        </div>
        {line.issue ? (
          <p role="status" className="mt-2 text-xs font-medium text-danger">
            {LINE_ISSUE_MESSAGES[line.issue]}
            {line.issue === "insufficient-stock" ? ` (${line.maxQuantity} available)` : ""}
          </p>
        ) : line.quantity > 1 ? (
          <p className="mt-1 text-xs text-muted">{formatMoney(line.unitPricePesewas)} each</p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-3 pt-3">
          {blocked ? (
            <span />
          ) : (
            <QuantityStepper
              size="sm"
              label={`Quantity for ${line.productName}`}
              value={line.quantity}
              max={Math.max(line.maxQuantity, line.quantity)}
              disabled={pending}
              onChange={(value) => void updateItem(line.id, value)}
            />
          )}
          <button
            type="button"
            onClick={() => void removeItem(line.id)}
            disabled={pending}
            className="text-xs uppercase tracking-[0.16em] text-muted underline-offset-4 hover:text-espresso hover:underline disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      </div>
    </li>
  );
}
