import Link from "next/link";

import { getNavigation } from "@/lib/catalog/queries";
import { cn } from "@/lib/utils";

const segments = [
  { label: "All", href: "/shop" },
  { label: "New arrivals", href: "/shop/new-arrivals" },
  { label: "Best sellers", href: "/shop/best-sellers" },
];

/** Horizontal category navigation shared by listing pages. */
export async function CategoryNav({ active }: { active: string }) {
  const { categories } = await getNavigation();
  const links = [...segments, ...categories.map((category) => ({ label: category.name, href: `/shop/category/${category.slug}` }))];

  return (
    <nav aria-label="Shop categories" className="no-scrollbar -mx-4 overflow-x-auto px-4">
      <ul className="flex min-w-max items-center gap-7 pb-1">
        {links.map((link) => {
          const isActive = link.href === active;
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "eyebrow block py-2 transition-colors",
                  isActive ? "border-b border-espresso text-espresso" : "text-muted hover:text-espresso",
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
