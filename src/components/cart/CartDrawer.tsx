"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import { ButtonLink, buttonClasses } from "@/components/ui/Button";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

import { CartLine } from "./CartLine";
import { FreeDeliveryProgress } from "./FreeDeliveryProgress";
import { useStorefront } from "./StorefrontProvider";

/** Slide-in bag. Totals shown are the server's; delivery is calculated at checkout. */
export function CartDrawer() {
  const { cart, drawerOpen, closeDrawer, ready } = useStorefront();
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close the bag when the visitor navigates to another page.
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    closeDrawer();
  }, [pathname, closeDrawer]);

  useEffect(() => {
    if (!drawerOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeDrawer();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawerOpen, closeDrawer]);

  const empty = cart.lines.length === 0;

  return (
    <AnimatePresence>
      {drawerOpen ? (
        <>
          <motion.div
            key="cart-backdrop"
            aria-hidden="true"
            onClick={closeDrawer}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45 }}
            className="fixed inset-0 z-[80] bg-night/45 backdrop-blur-[2px]"
          />
          <motion.aside
            key="cart-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-drawer-title"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.65, ease: EASE_LUXE }}
            className="fixed inset-y-0 right-0 z-[81] flex w-full max-w-[460px] flex-col bg-ivory text-espresso shadow-[-30px_0_80px_-40px_rgba(33,25,22,0.6)]"
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-6 lg:h-[76px]">
              <h2 id="cart-drawer-title" className="font-serif text-2xl">
                Your bag {cart.itemCount > 0 ? <span className="text-base text-muted">({cart.itemCount})</span> : null}
              </h2>
              <button ref={closeRef} type="button" onClick={closeDrawer} aria-label="Close bag" className="-mr-2 flex size-11 items-center justify-center">
                <X size={22} strokeWidth={1.25} aria-hidden="true" />
              </button>
            </div>

            {!ready ? (
              <div className="space-y-4 p-6" aria-busy="true">
                <div className="skeleton h-28" />
                <div className="skeleton h-28" />
              </div>
            ) : empty ? (
              <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
                <p className="font-serif text-3xl italic">Your bag is empty.</p>
                <p className="mt-3 text-sm text-muted">Begin with a piece for your everyday ritual.</p>
                <ButtonLink href="/shop" className="mt-8" onClick={closeDrawer}>
                  Discover the collection
                </ButtonLink>
              </div>
            ) : (
              <>
                <div className="border-b border-line px-6 py-4">
                  <FreeDeliveryProgress cart={cart} />
                </div>
                <ul className="flex-1 divide-y divide-line overflow-y-auto overscroll-contain px-6">
                  {cart.lines.map((line) => (
                    <CartLine key={line.id} line={line} onNavigate={closeDrawer} />
                  ))}
                </ul>
                <div className="shrink-0 space-y-4 border-t border-line bg-cream px-6 pb-[max(env(safe-area-inset-bottom),1.5rem)] pt-5">
                  {cart.discount ? (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-muted">Discount ({cart.discount.code})</span>
                      <span className="tabular-nums text-gold-deep">−{formatMoney(cart.discount.amountPesewas)}</span>
                    </div>
                  ) : null}
                  <div className="flex items-baseline justify-between">
                    <span className="eyebrow">Subtotal</span>
                    <span className="text-xl font-medium tabular-nums" data-testid="drawer-subtotal">
                      {formatMoney(cart.subtotalPesewas - (cart.discount?.amountPesewas ?? 0))}
                    </span>
                  </div>
                  <p className="text-xs text-muted">Delivery and any discount codes are confirmed at checkout.</p>
                  {cart.hasIssues ? (
                    <p role="alert" className="text-xs text-danger">
                      Please update the highlighted items before checking out.
                    </p>
                  ) : null}
                  <Link
                    href="/checkout"
                    onClick={closeDrawer}
                    aria-disabled={cart.hasIssues}
                    className={cn(buttonClasses({ size: "lg", className: "w-full" }))}
                  >
                    Checkout
                  </Link>
                  <div className="flex items-center justify-between text-xs uppercase tracking-[0.16em]">
                    <Link href="/cart" onClick={closeDrawer} className="link-underline">
                      View bag
                    </Link>
                    <button type="button" onClick={closeDrawer} className="link-underline uppercase tracking-[0.16em]">
                      Continue shopping
                    </button>
                  </div>
                </div>
              </>
            )}
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
