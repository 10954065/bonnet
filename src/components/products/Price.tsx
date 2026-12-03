import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

interface PriceProps {
  pesewas: number;
  compareAtPesewas?: number | null;
  from?: boolean;
  className?: string;
  compact?: boolean;
}

/** Price with optional compare-at (sale) price, announced clearly to screen readers. */
export function Price({ pesewas, compareAtPesewas, from = false, className, compact = true }: PriceProps) {
  const onSale = typeof compareAtPesewas === "number" && compareAtPesewas > pesewas;
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-2 tabular-nums", className)}>
      {from ? <span className="text-xs text-muted">From</span> : null}
      <span className={cn(onSale && "text-gold-deep")}>
        {onSale ? <span className="sr-only">Sale price </span> : null}
        {formatMoney(pesewas, { compact })}
      </span>
      {onSale ? (
        <span className="text-xs text-muted line-through">
          <span className="sr-only">Original price </span>
          {formatMoney(compareAtPesewas, { compact })}
        </span>
      ) : null}
    </p>
  );
}
