"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { signOut } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const links = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/wishlist", label: "Wishlist" },
] as const;

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-0 lg:px-0">
      {links.map((link) => {
        const active = link.href === "/account" ? pathname === link.href : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "shrink-0 whitespace-nowrap border-b-2 px-3 py-3 text-sm transition-colors lg:border-b-0 lg:border-l-2 lg:px-5",
              active ? "border-gold text-espresso" : "border-transparent text-muted hover:text-espresso",
            )}
          >
            {link.label}
          </Link>
        );
      })}
      <form action={signOut} className="shrink-0 lg:mt-6">
        <button type="submit" className="whitespace-nowrap px-3 py-3 text-sm text-muted transition-colors hover:text-espresso lg:px-5">
          Sign out
        </button>
      </form>
    </nav>
  );
}
