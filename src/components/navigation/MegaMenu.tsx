"use client";

import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import type { CollectionData, NavCategory } from "@/lib/catalog/types";

export type MegaKey = "shop" | "collections";

interface MegaMenuProps {
  active: MegaKey;
  categories: NavCategory[];
  collections: CollectionData[];
  onNavigate: () => void;
}

const discover = [
  { label: "Shop all", href: "/shop" },
  { label: "New arrivals", href: "/shop/new-arrivals" },
  { label: "Best sellers", href: "/shop/best-sellers" },
];

export function MegaMenu({ active, categories, collections, onNavigate }: MegaMenuProps) {
  const feature = collections[0];

  return (
    <motion.div
      id="mega-menu"
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.45, ease: EASE_LUXE }}
      className="absolute inset-x-0 top-full hidden border-b border-line bg-ivory text-espresso shadow-[0_40px_60px_-50px_rgba(38,28,24,0.45)] lg:block"
    >
      {active === "shop" ? (
        <div className="container-luxe grid grid-cols-12 gap-10 py-12">
          <div className="col-span-3">
            <p className="eyebrow mb-6 text-muted">Discover</p>
            <ul className="space-y-3">
              {discover.map((item) => (
                <li key={item.href}>
                  <Link href={item.href} onClick={onNavigate} className="font-serif text-[1.75rem] leading-tight transition-colors hover:text-gold-deep">
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="col-span-5">
            <p className="eyebrow mb-6 text-muted">Categories</p>
            <ul className="grid grid-cols-2 gap-x-8 gap-y-6">
              {categories.map((category) => (
                <li key={category.slug}>
                  <Link href={`/shop/category/${category.slug}`} onClick={onNavigate} className="link-underline text-[0.95rem] font-medium">
                    {category.name}
                  </Link>
                  {category.children.length > 0 ? (
                    <ul className="mt-2 space-y-1.5">
                      {category.children.map((child) => (
                        <li key={child.slug}>
                          <Link
                            href={`/shop/category/${child.slug}`}
                            onClick={onNavigate}
                            className="text-sm text-muted transition-colors hover:text-espresso"
                          >
                            {child.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>

          {feature ? (
            <Link
              href={`/collections/${feature.slug}`}
              onClick={onNavigate}
              className="group col-span-4 block"
            >
              <div className="relative aspect-[5/4] overflow-hidden bg-champagne">
                {feature.imageUrl ? (
                  <Image
                    src={feature.imageUrl}
                    alt=""
                    fill
                    sizes="30vw"
                    className="object-cover transition-transform duration-[1.6s] ease-luxe group-hover:scale-[1.04]"
                  />
                ) : null}
              </div>
              <p className="eyebrow mt-4 text-muted">Featured collection</p>
              <p className="mt-1 font-serif text-2xl">{feature.name}</p>
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="container-luxe grid grid-cols-4 gap-6 py-12">
          {collections.slice(0, 4).map((collection) => (
            <Link key={collection.slug} href={`/collections/${collection.slug}`} onClick={onNavigate} className="group block">
              <div className="relative aspect-[4/5] overflow-hidden bg-champagne">
                {collection.imageUrl ? (
                  <Image
                    src={collection.imageUrl}
                    alt=""
                    fill
                    sizes="22vw"
                    className="object-cover transition-transform duration-[1.6s] ease-luxe group-hover:scale-[1.04]"
                  />
                ) : null}
              </div>
              <p className="mt-4 font-serif text-2xl">{collection.name}</p>
              {collection.tagline ? <p className="mt-1 text-sm text-muted">{collection.tagline}</p> : null}
            </Link>
          ))}
        </div>
      )}
    </motion.div>
  );
}
