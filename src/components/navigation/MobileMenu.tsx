"use client";

import { ChevronDown, Heart, PackageSearch, ShoppingBag, User, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import { InstagramIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Wordmark } from "@/components/ui/Wordmark";
import type { CollectionData, NavCategory } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
  storeName: string;
  logoUrl: string | null;
  categories: NavCategory[];
  collections: CollectionData[];
  whatsappUrl: string | null;
  instagramUrl: string | null;
}

const primaryLinks = [
  { label: "Home", href: "/" },
  { label: "Shop all", href: "/shop" },
  { label: "Personalise a bonnet", href: "/personalise" },
  { label: "New arrivals", href: "/shop/new-arrivals" },
  { label: "Best sellers", href: "/shop/best-sellers" },
  { label: "Our story", href: "/our-story" },
];

export function MobileMenu({ open, onClose, storeName, logoUrl, categories, collections, whatsappUrl, instagramUrl }: MobileMenuProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="mobile-menu"
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          initial={{ clipPath: "inset(0 0 100% 0)" }}
          animate={{ clipPath: "inset(0 0 0% 0)" }}
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.7, ease: EASE_LUXE }}
          className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-ivory text-espresso lg:hidden"
        >
          <div className="container-luxe grid h-16 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b border-line">
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="-ml-2 flex size-11 items-center justify-center"
            >
              <X size={22} strokeWidth={1.25} aria-hidden="true" />
            </button>
            <Link href="/" onClick={onClose} aria-label={`${storeName} — home`}>
              <Wordmark name={storeName} logoUrl={logoUrl} />
            </Link>
            <span />
          </div>

          <motion.nav
            aria-label="Mobile"
            className="container-luxe flex-1 pt-8"
            initial="hidden"
            animate="visible"
            variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06, delayChildren: 0.25 } } }}
          >
            <ul>
              {primaryLinks.map((link) => (
                <motion.li
                  key={link.href}
                  variants={{
                    hidden: { opacity: 0, y: 18 },
                    visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_LUXE } },
                  }}
                  className="border-b border-line"
                >
                  <Link href={link.href} onClick={onClose} className="block py-4 font-serif text-[2.1rem] leading-tight">
                    {link.label}
                  </Link>
                </motion.li>
              ))}
              <motion.li
                variants={{
                  hidden: { opacity: 0, y: 18 },
                  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE_LUXE } },
                }}
                className="border-b border-line"
              >
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((value) => !value)}
                  aria-expanded={categoriesOpen}
                  className="flex w-full items-center justify-between py-4 font-serif text-[2.1rem] leading-tight"
                >
                  Categories
                  <ChevronDown
                    size={22}
                    strokeWidth={1.25}
                    aria-hidden="true"
                    className={cn("transition-transform duration-500", categoriesOpen && "rotate-180")}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {categoriesOpen ? (
                    <motion.ul
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.5, ease: EASE_LUXE }}
                      className="overflow-hidden"
                    >
                      {categories.flatMap((category) => [
                        <li key={category.slug}>
                          <Link href={`/shop/category/${category.slug}`} onClick={onClose} className="block py-2.5 text-base font-medium">
                            {category.name}
                          </Link>
                        </li>,
                        ...category.children.map((child) => (
                          <li key={child.slug}>
                            <Link href={`/shop/category/${child.slug}`} onClick={onClose} className="block py-2 pl-4 text-sm text-muted">
                              {child.name}
                            </Link>
                          </li>
                        )),
                      ])}
                      <li className="h-4" aria-hidden="true" />
                    </motion.ul>
                  ) : null}
                </AnimatePresence>
              </motion.li>
            </ul>

            {collections.length > 0 ? (
              <div className="mt-10">
                <p className="eyebrow mb-4 text-muted">Collections</p>
                <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2">
                  {collections.map((collection) => (
                    <Link
                      key={collection.slug}
                      href={`/collections/${collection.slug}`}
                      onClick={onClose}
                      className="w-[44%] shrink-0 snap-start"
                    >
                      <div className="relative aspect-[4/5] overflow-hidden bg-champagne">
                        {collection.imageUrl ? (
                          <Image src={collection.imageUrl} alt="" fill sizes="45vw" className="object-cover" />
                        ) : null}
                      </div>
                      <p className="mt-2 font-serif text-lg leading-tight">{collection.name}</p>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </motion.nav>

          <div className="container-luxe mt-10 grid shrink-0 grid-cols-2 gap-px border-t border-line pb-[max(env(safe-area-inset-bottom),1rem)] pt-4 text-sm">
            <Link href="/account" onClick={onClose} className="flex items-center gap-3 py-3">
              <User size={18} strokeWidth={1.25} aria-hidden="true" /> Account
            </Link>
            <Link href="/cart" onClick={onClose} className="flex items-center gap-3 py-3">
              <ShoppingBag size={18} strokeWidth={1.25} aria-hidden="true" /> Bag
            </Link>
            <Link href="/wishlist" onClick={onClose} className="flex items-center gap-3 py-3">
              <Heart size={18} strokeWidth={1.25} aria-hidden="true" /> Wishlist
            </Link>
            <Link href="/order-lookup" onClick={onClose} className="flex items-center gap-3 py-3">
              <PackageSearch size={18} strokeWidth={1.25} aria-hidden="true" /> Track an order
            </Link>
            {whatsappUrl ? (
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3">
                <WhatsAppIcon size={18} /> WhatsApp us
              </a>
            ) : null}
            {instagramUrl ? (
              <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 py-3">
                <InstagramIcon size={18} /> Instagram
              </a>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
