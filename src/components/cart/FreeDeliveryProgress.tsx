"use client";

import { motion } from "motion/react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import type { CartView } from "@/lib/cart/types";
import { formatMoney } from "@/lib/money";

export function FreeDeliveryProgress({ cart }: { cart: CartView }) {
  const threshold = cart.freeDeliveryThresholdPesewas;
  const remaining = cart.amountToFreeDeliveryPesewas;
  if (!threshold || remaining === null || cart.lines.length === 0) return null;
  const progress = Math.min(1, (threshold - remaining) / threshold);

  return (
    <div className="space-y-2.5">
      <p className="text-xs text-espresso/80">
        {remaining > 0 ? (
          <>
            You&apos;re <span className="font-semibold">{formatMoney(remaining, { compact: true })}</span> away from
            complimentary delivery.
          </>
        ) : (
          "You've unlocked complimentary delivery."
        )}
      </p>
      <div className="h-px w-full bg-espresso/15" aria-hidden="true">
        <motion.div
          className="h-px bg-gold-deep"
          initial={false}
          animate={{ width: `${progress * 100}%` }}
          transition={{ duration: 0.8, ease: EASE_LUXE }}
        />
      </div>
    </div>
  );
}
