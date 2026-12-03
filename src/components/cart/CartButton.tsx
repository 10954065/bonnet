import { ShoppingBag } from "lucide-react";
import Link from "next/link";

/** Shopping bag entry point. Replaced by the live cart drawer trigger in the commerce phase. */
export function CartButton() {
  return (
    <Link href="/cart" aria-label="Shopping bag" className="flex size-11 items-center justify-center transition-opacity hover:opacity-70">
      <ShoppingBag size={19} strokeWidth={1.25} aria-hidden="true" />
    </Link>
  );
}
