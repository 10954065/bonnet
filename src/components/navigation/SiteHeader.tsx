"use client";

import { Heart, Menu, Search, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { Wordmark } from "@/components/ui/Wordmark";
import type { CollectionData, NavCategory } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";

import { MegaMenu, type MegaKey } from "./MegaMenu";
import { MobileMenu } from "./MobileMenu";
import { SearchOverlay } from "./SearchOverlay";

interface SiteHeaderProps {
  storeName: string;
  logoUrl: string | null;
  categories: NavCategory[];
  collections: CollectionData[];
  whatsappUrl: string | null;
  instagramUrl: string | null;
  /** The bag button (rendered by the cart module). */
  cartSlot: ReactNode;
}

const SCROLL_THRESHOLD = 24;
const MEGA_CLOSE_DELAY = 160;

export function SiteHeader({ storeName, logoUrl, categories, collections, whatsappUrl, instagramUrl, cartSlot }: SiteHeaderProps) {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState<MegaKey | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close every overlay when the route changes (derived during render, no effect needed).
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setMega(null);
    setMobileOpen(false);
    setSearchOpen(false);
  }

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > SCROLL_THRESHOLD);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!mega) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMega(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mega]);

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setMega(null), MEGA_CLOSE_DELAY);
  };
  const openMega = (key: MegaKey) => {
    cancelClose();
    setMega(key);
  };

  const isHome = pathname === "/";
  const transparent = isHome && !scrolled && !mega && !searchOpen;

  const navTrigger = (key: MegaKey, label: string) => (
    <button
      type="button"
      aria-expanded={mega === key}
      aria-controls="mega-menu"
      onMouseEnter={() => openMega(key)}
      onFocus={() => cancelClose()}
      onClick={() => setMega((current) => (current === key ? null : key))}
      className="eyebrow relative py-2 after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-luxe hover:after:scale-x-100 aria-expanded:after:scale-x-100"
    >
      {label}
    </button>
  );

  return (
    <>
      <header
        onMouseLeave={scheduleClose}
        onMouseEnter={cancelClose}
        className={cn(
          "sticky top-0 z-50 border-b transition-[background-color,color,border-color,backdrop-filter] duration-500 ease-luxe",
          transparent
            ? "border-transparent bg-transparent text-cream"
            : "border-line bg-ivory/95 text-espresso backdrop-blur-md supports-[backdrop-filter]:bg-ivory/85",
        )}
      >
        <div className="container-luxe grid h-16 grid-cols-[1fr_auto_1fr] items-center lg:h-[76px]">
          <div className="flex items-center gap-9">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              aria-expanded={mobileOpen}
              className="-ml-2 flex size-11 items-center justify-center lg:hidden"
            >
              <Menu size={22} strokeWidth={1.25} aria-hidden="true" />
            </button>
            <nav aria-label="Primary" className="hidden items-center gap-9 lg:flex">
              <Link
                href="/"
                aria-current={isHome ? "page" : undefined}
                onMouseEnter={scheduleClose}
                className="eyebrow relative py-2 after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-luxe hover:after:scale-x-100 aria-[current=page]:after:scale-x-100"
              >
                Home
              </Link>
              {navTrigger("shop", "Shop")}
              {navTrigger("collections", "Collections")}
              <Link
                href="/personalise"
                onMouseEnter={scheduleClose}
                className="eyebrow relative py-2 after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-luxe hover:after:scale-x-100"
              >
                Personalise
              </Link>
              <Link
                href="/our-story"
                onMouseEnter={scheduleClose}
                className="eyebrow relative py-2 after:absolute after:inset-x-0 after:bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-luxe hover:after:scale-x-100"
              >
                Our Story
              </Link>
            </nav>
          </div>

          <Link href="/" aria-label={`${storeName} — home`} className="flex items-center justify-center px-2">
            <Wordmark name={storeName} logoUrl={logoUrl} />
          </Link>

          <div className="flex items-center justify-end gap-0.5 sm:gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMega(null);
                setSearchOpen(true);
              }}
              aria-label="Search"
              className="flex size-11 items-center justify-center transition-opacity hover:opacity-70"
            >
              <Search size={19} strokeWidth={1.25} aria-hidden="true" />
            </button>
            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="hidden size-11 items-center justify-center transition-opacity hover:opacity-70 sm:flex"
            >
              <Heart size={18} strokeWidth={1.25} aria-hidden="true" />
            </Link>
            <Link
              href="/account"
              aria-label="Account"
              className="hidden size-11 items-center justify-center transition-opacity hover:opacity-70 sm:flex"
            >
              <User size={19} strokeWidth={1.25} aria-hidden="true" />
            </Link>
            {cartSlot}
          </div>
        </div>

        <AnimatePresence>
          {mega ? (
            <MegaMenu
              key="mega"
              active={mega}
              categories={categories}
              collections={collections}
              onNavigate={() => setMega(null)}
            />
          ) : null}
        </AnimatePresence>
      </header>

      <MobileMenu
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        storeName={storeName}
        logoUrl={logoUrl}
        categories={categories}
        collections={collections}
        whatsappUrl={whatsappUrl}
        instagramUrl={instagramUrl}
      />
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
