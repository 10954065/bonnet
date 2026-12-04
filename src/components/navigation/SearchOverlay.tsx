"use client";

import { ArrowRight, Search, X } from "lucide-react";
import Form from "next/form";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";

const suggestions = [
  { label: "Satin bonnet", href: "/shop?q=bonnet" },
  { label: "Personalised bonnet", href: "/personalise" },
  { label: "Oversized bonnet", href: "/shop/category/oversized-bonnets" },
  { label: "Bonnets to gift", href: "/collections/bonnets-to-gift" },
];

export function SearchOverlay({ open, onClose }: { open: boolean; onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="search-backdrop"
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="fixed inset-0 z-[60] bg-night/40 backdrop-blur-[2px]"
          />
          <motion.div
            key="search-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Search the store"
            initial={{ y: "-100%" }}
            animate={{ y: 0 }}
            exit={{ y: "-100%" }}
            transition={{ duration: 0.6, ease: EASE_LUXE }}
            className="fixed inset-x-0 top-0 z-[61] bg-ivory text-espresso"
          >
            <div className="container-luxe py-6 lg:py-10">
              <div className="flex items-center justify-between">
                <p className="eyebrow text-muted">Search</p>
                <button type="button" onClick={onClose} aria-label="Close search" className="-mr-2 flex size-11 items-center justify-center">
                  <X size={22} strokeWidth={1.25} aria-hidden="true" />
                </button>
              </div>
              <Form action="/shop" onSubmit={onClose} className="mt-2 flex items-center gap-4 border-b border-espresso/30 focus-within:border-espresso">
                <Search size={22} strokeWidth={1.25} aria-hidden="true" className="shrink-0 text-muted" />
                <label htmlFor="site-search" className="sr-only">
                  Search products
                </label>
                <input
                  ref={inputRef}
                  id="site-search"
                  name="q"
                  type="search"
                  required
                  maxLength={80}
                  placeholder="What are you looking for?"
                  className="h-16 w-full bg-transparent font-serif text-2xl outline-none placeholder:text-taupe lg:h-20 lg:text-4xl"
                />
                <button type="submit" aria-label="Submit search" className="flex size-11 shrink-0 items-center justify-center">
                  <ArrowRight size={22} strokeWidth={1.25} aria-hidden="true" />
                </button>
              </Form>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <span className="eyebrow text-muted">Popular</span>
                {suggestions.map((item) => (
                  <Link key={item.href} href={item.href} onClick={onClose} className="link-underline text-sm">
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>
  );
}
