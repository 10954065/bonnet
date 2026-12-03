"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import { cn } from "@/lib/utils";

import { useStorefront } from "./StorefrontProvider";

/** Discreet notifications for cart and wishlist feedback. */
export function Toaster() {
  const { notices, dismiss } = useStorefront();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[90] flex flex-col items-center gap-2 px-4">
      <AnimatePresence initial={false}>
        {notices.map((notice) => (
          <motion.div
            key={notice.id}
            layout
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.45, ease: EASE_LUXE }}
            role={notice.tone === "error" ? "alert" : "status"}
            className={cn(
              "pointer-events-auto flex w-full max-w-md items-center gap-4 px-5 py-3.5 text-sm shadow-[0_20px_50px_-25px_rgba(33,25,22,0.6)]",
              notice.tone === "error" ? "bg-espresso text-cream" : "bg-night text-cream",
            )}
          >
            <span className="flex-1">{notice.message}</span>
            {notice.action ? (
              <Link href={notice.action.href} className="eyebrow shrink-0 text-gold hover:text-cream">
                {notice.action.label}
              </Link>
            ) : null}
            <button type="button" onClick={() => dismiss(notice.id)} aria-label="Dismiss" className="shrink-0 opacity-70 hover:opacity-100">
              <X size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
