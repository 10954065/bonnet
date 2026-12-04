"use client";

import { QuantityStepper } from "@/components/cart/QuantityStepper";
import { Button } from "@/components/ui/Button";
import { formatMoney } from "@/lib/money";

export interface SummaryLine {
  label: string;
  value: string;
  pricePesewas: number | null;
}

/**
 * Review of the whole design with a live estimate. The bag and checkout
 * always re-price on the server; this is the same arithmetic, for display.
 */
export function StudioSummary({
  lines,
  unitPesewas,
  quantity,
  maxQuantity,
  onQuantity,
  onAdd,
  addLabel,
  disabled,
  productionTime,
}: {
  lines: SummaryLine[];
  unitPesewas: number;
  quantity: number;
  maxQuantity: number;
  onQuantity: (value: number) => void;
  onAdd: () => void;
  addLabel: string;
  disabled: boolean;
  productionTime: string;
}) {
  return (
    <div className="border-t border-line pt-8" id="studio-review">
      <h2 className="eyebrow mb-4 text-espresso">Your design</h2>
      <dl className="space-y-2 text-sm" data-testid="studio-summary">
        {lines.map((line, index) => (
          <div key={`${line.label}-${index}`} className="flex justify-between gap-4">
            <dt className="text-muted">
              {line.label}
              {line.value ? <span className="text-espresso"> · {line.value}</span> : null}
            </dt>
            <dd className="shrink-0 tabular-nums">{line.pricePesewas === null ? "" : line.pricePesewas === 0 ? "Included" : formatMoney(line.pricePesewas)}</dd>
          </div>
        ))}
        <div className="flex justify-between border-t border-line pt-3 text-base">
          <dt>Total{quantity > 1 ? ` (${quantity})` : ""}</dt>
          <dd className="font-medium tabular-nums" data-testid="studio-total">
            {formatMoney(unitPesewas * quantity)}
          </dd>
        </div>
      </dl>

      <div className="mt-6 flex items-center gap-3">
        <QuantityStepper label="Quantity" value={quantity} max={Math.max(1, maxQuantity)} disabled={disabled} onChange={onQuantity} />
        <Button size="lg" className="flex-1" disabled={disabled} onClick={onAdd} data-testid="studio-add">
          {addLabel}
        </Button>
      </div>
      <ul className="mt-6 space-y-2 text-xs leading-relaxed text-muted">
        <li>Handmade to order — ready to dispatch in {productionTime}.</li>
        <li>Personalised pieces are made just for you, so they can&apos;t be returned unless faulty.</li>
        <li>No account needed — check out as a guest.</li>
      </ul>
    </div>
  );
}

/** Phones: the total and the bag button stay in reach while scrolling through the choices. */
export function StickyAddBar({ totalPesewas, onAdd, addLabel, disabled }: { totalPesewas: number; onAdd: () => void; addLabel: string; disabled: boolean }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-sm lg:hidden" data-testid="studio-sticky-bar">
      <div className="mx-auto flex max-w-xl items-center gap-4">
        <div className="min-w-0">
          <p className="text-[0.62rem] uppercase tracking-[0.16em] text-muted">Total</p>
          <p className="font-medium tabular-nums">{formatMoney(totalPesewas)}</p>
        </div>
        <Button size="lg" className="flex-1" disabled={disabled} onClick={onAdd} data-testid="studio-add-sticky">
          {addLabel}
        </Button>
      </div>
    </div>
  );
}
