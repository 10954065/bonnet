"use client";

import {
  Activity,
  BadgePercent,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PenLine,
  Scissors,
  Settings,
  ShoppingBag,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";

import { Wordmark } from "@/components/ui/Wordmark";
import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/production", label: "Production", icon: Scissors },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/catalogue", label: "Categories & collections", icon: FolderTree },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/discounts", label: "Discounts", icon: BadgePercent },
  { href: "/admin/content", label: "Homepage & pages", icon: PenLine },
  { href: "/admin/settings", label: "Settings & delivery", icon: Settings },
  { href: "/admin/activity", label: "Activity log", icon: Activity },
] as const;

function NavList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <ul className="space-y-0.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = href === "/admin" ? pathname === href : pathname.startsWith(href);
        return (
          <li key={href}>
            <Link
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 border-l-2 px-5 py-2.5 text-sm transition-colors",
                active ? "border-gold bg-white/5 text-cream" : "border-transparent text-cream/65 hover:bg-white/5 hover:text-cream",
              )}
            >
              <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function LiveNavList({ onNavigate }: { onNavigate?: () => void }) {
  return <NavList pathname={usePathname()} onNavigate={onNavigate} />;
}

/** The active state needs the URL, which streams in for dynamic routes; the links render immediately. */
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavList pathname="" onNavigate={onNavigate} />}>
      <LiveNavList onNavigate={onNavigate} />
    </Suspense>
  );
}

function SidebarFooter({ storeName }: { storeName: string }) {
  return (
    <div className="space-y-1 border-t border-white/10 px-5 py-5 text-sm">
      <Link href="/" target="_blank" className="flex items-center gap-3 py-1.5 text-cream/65 hover:text-cream">
        <ExternalLink size={15} strokeWidth={1.5} aria-hidden="true" /> View {storeName}
      </Link>
      <form action={signOut}>
        <button type="submit" className="flex items-center gap-3 py-1.5 text-cream/65 hover:text-cream">
          <LogOut size={15} strokeWidth={1.5} aria-hidden="true" /> Sign out
        </button>
      </form>
    </div>
  );
}

export function AdminShell({ storeName, children }: { storeName: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="flex min-h-svh bg-ivory">
      <aside className="sticky top-0 hidden h-svh w-64 shrink-0 flex-col bg-night text-cream lg:flex print:hidden">
        <Link href="/admin" className="flex flex-col items-center gap-1 border-b border-white/10 px-5 py-7">
          <Wordmark name={storeName} className="text-[1.6rem]" />
          <span className="mt-2 text-[0.6rem] uppercase tracking-[0.3em] text-gold">Atelier admin</span>
        </Link>
        <nav aria-label="Admin" className="flex-1 overflow-y-auto py-4">
          <NavLinks />
        </nav>
        <SidebarFooter storeName={storeName} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-ivory/95 px-4 backdrop-blur lg:hidden print:hidden">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open admin menu" className="flex size-10 items-center justify-center">
            <Menu size={20} strokeWidth={1.5} aria-hidden="true" />
          </button>
          <Wordmark name={storeName} className="text-[1.3rem]" />
          <span className="size-10" />
        </div>

        {open ? (
          <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
            <button type="button" aria-label="Close admin menu" className="absolute inset-0 bg-night/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 flex w-72 flex-col bg-night text-cream">
              <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
                <span className="text-[0.6rem] uppercase tracking-[0.3em] text-gold">Atelier admin</span>
                <button type="button" onClick={() => setOpen(false)} aria-label="Close admin menu" className="flex size-9 items-center justify-center">
                  <X size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <nav aria-label="Admin" className="flex-1 overflow-y-auto py-4">
                <NavLinks onNavigate={() => setOpen(false)} />
              </nav>
              <SidebarFooter storeName={storeName} />
            </div>
          </div>
        ) : null}

        <main id="main" className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-8 sm:px-8 lg:px-12 lg:py-12">
          {children}
        </main>
      </div>
    </div>
  );
}
