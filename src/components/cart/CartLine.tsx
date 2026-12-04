"use client";

import Image from "next/image";
import Link from "next/link";

import { BonnetPreview } from "@/components/personalize/BonnetPreview";
import { LINE_ISSUE_MESSAGES, type CartLineView } from "@/lib/cart/types";
import { formatMoney } from "@/lib/money";
import { studioHref } from "@/lib/customization/studio-url";
import { describePersonalization } from "@/lib/personalization/options";
import { cn } from "@/lib/utils";

import { QuantityStepper } from "./QuantityStepper";
import { useStorefront } from "./StorefrontProvider";

export function CartLine({ line, onNavigate, size = "sm" }: { line: CartLineView; onNavigate?: () => void; size?: "sm" | "md" }) {
  const { updateItem, removeItem, pending } = useStorefront();
  const href = `/products/${line.productSlug}`;
  const blocked = line.issue === "unavailable" || line.issue === "out-of-stock" || line.issue === "options-changed";

  return (
    <li data-testid="cart-line" className={cn("flex gap-4 py-5", blocked && "opacity-70")}>
      <Link href={href} onClick={onNavigate} className={cn("relative shrink-0 overflow-hidden bg-sand", size === "sm" ? "h-28 w-22" : "h-36 w-28")}>
        {line.personalization ? (
          <span className="absolute inset-0 flex items-center bg-[radial-gradient(ellipse_at_50%_40%,#fffdf9,#ece3d6)] px-0.5">
            <BonnetPreview design={{ satinHex: line.colorHex, ...line.personalization }} label={`Your design: ${line.personalization.name}`} />
          </span>
        ) : line.imageUrl ? (
          <Image src={line.imageUrl} alt={line.imageAlt} fill sizes="120px" className="object-cover" />
        ) : null}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={href} onClick={onNavigate} className="font-serif text-lg leading-tight hover:text-gold-deep">
              {line.productName}
            </Link>
            <p className="mt-1 text-xs text-muted">{line.variantName}</p>
            {line.personalization ? (
              <dl className="mt-1.5 space-y-0.5 text-xs text-espresso/75" data-testid="cart-personalization">
                {describePersonalization(line.personalization).map((row) => (
                  <div key={row.label} className="flex gap-1.5">
                    <dt className="text-muted">{row.label}:</dt>
                    <dd className={row.label === "Name" ? "font-medium text-espresso" : undefined}>{row.value}</dd>
                  </div>
                ))}
                {line.configuration?.rows.map((row, index) => (
                  <div key={`${row.label}-${index}`} className="flex gap-1.5">
                    <dt className="text-muted">{row.label}:</dt>
                    <dd>{row.value}</dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {line.personalization ? (
              <p className="mt-1.5 flex flex-wrap gap-x-3 text-[0.7rem] text-muted">
                {line.configuration ? <span data-testid="cart-config-id">Design {line.configuration.id}</span> : null}
                <Link
                  href={studioHref({ productSlug: line.productSlug, variantId: line.variantId, personalization: line.personalization })}
                  onClick={onNavigate}
                  className="underline underline-offset-4 hover:text-espresso"
                  data-testid="cart-view-design"
                >
                  View design
                </Link>
              </p>
            ) : null}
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
