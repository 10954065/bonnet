"use client";

import { Heart } from "lucide-react";
import { motion } from "motion/react";
import { useTransition } from "react";

import { useStorefront } from "@/components/cart/StorefrontProvider";
import { cn } from "@/lib/utils";

export function WishlistButton({
  productId,
  productName,
  className,
  variant = "overlay",
}: {
  productId: string;
  productName: string;
  className?: string;
  variant?: "overlay" | "inline";
}) {
  const { wishlist, toggleWish } = useStorefront();
  const [pending, startTransition] = useTransition();
  const saved = wishlist.has(productId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from wishlist` : `Save ${productName} to wishlist`}
      disabled={pending}
      onClick={() => startTransition(async () => void (await toggleWish(productId)))}
      className={cn(
        "z-10 flex items-center justify-center transition-colors",
        variant === "overlay" ? "size-9 rounded-full bg-ivory/90 backdrop-blur hover:bg-ivory" : "size-12 border border-espresso/25 hover:border-espresso",
        className,
      )}
    >
      <motion.span key={String(saved)} initial={{ scale: 0.7 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}>
        <Heart
          size={variant === "overlay" ? 15 : 18}
          strokeWidth={1.4}
          aria-hidden="true"
          className={cn(saved ? "fill-espresso text-espresso" : "text-espresso")}
        />
      </motion.span>
    </button>
  );
}
