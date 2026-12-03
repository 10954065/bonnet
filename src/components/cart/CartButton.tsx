"use client";

import { ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { useStorefront } from "./StorefrontProvider";

/** Bag icon with a live item count; opens the cart drawer. */
export function CartButton() {
  const { cart, openDrawer } = useStorefront();
  const count = cart.itemCount;

  return (
    <button
      type="button"
      onClick={openDrawer}
      aria-label={count > 0 ? `Shopping bag, ${count} ${count === 1 ? "item" : "items"}` : "Shopping bag"}
      aria-haspopup="dialog"
      className="relative flex size-11 items-center justify-center transition-opacity hover:opacity-70"
    >
      <ShoppingBag size={19} strokeWidth={1.25} aria-hidden="true" />
      <AnimatePresence>
        {count > 0 ? (
          <motion.span
            key={count}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            data-testid="cart-count"
            className="absolute right-1 top-1.5 flex min-w-[1.05rem] items-center justify-center rounded-full bg-gold px-1 text-[0.6rem] font-semibold leading-[1.05rem] text-night"
          >
            {count}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </button>
  );
}
