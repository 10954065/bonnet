import { cacheLife } from "next/cache";
import Link from "next/link";

import { brand } from "@/config/brand";
import { NewsletterForm } from "@/components/newsletter/NewsletterForm";
import { FacebookIcon, InstagramIcon, TikTokIcon, WhatsAppIcon } from "@/components/ui/icons";
import { Wordmark } from "@/components/ui/Wordmark";
import { getNavigation } from "@/lib/catalog/queries";
import { getSection, getStoreSettings } from "@/lib/content/queries";
import { whatsappLink } from "@/lib/utils";

async function copyrightYear(): Promise<number> {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const [settings, { categories }, newsletter, year] = await Promise.all([
    getStoreSettings(),
    getNavigation(),
    getSection("newsletter"),
    copyrightYear(),
  ]);

  const whatsapp = whatsappLink(settings.whatsappNumber);
  const socials = [
    { href: settings.instagramUrl, label: "Instagram", Icon: InstagramIcon },
    { href: settings.tiktokUrl, label: "TikTok", Icon: TikTokIcon },
    { href: settings.facebookUrl, label: "Facebook", Icon: FacebookIcon },
    { href: whatsapp, label: "WhatsApp", Icon: WhatsAppIcon },
  ].filter((social): social is { href: string; label: string; Icon: typeof InstagramIcon } => Boolean(social.href));

  const columns = [
    {
      title: "Shop",
      links: [
        { label: "Shop all", href: "/shop" },
        { label: "New arrivals", href: "/shop/new-arrivals" },
        { label: "Best sellers", href: "/shop/best-sellers" },
        ...categories.slice(0, 5).map((category) => ({ label: category.name, href: `/shop/category/${category.slug}` })),
      ],
    },
    {
      title: "Customer care",
      links: [
        { label: "Contact us", href: "/contact" },
        { label: "Shipping & delivery", href: "/shipping" },
        { label: "Returns & exchanges", href: "/returns" },
        { label: "Track an order", href: "/order-lookup" },
        { label: "My account", href: "/account" },
      ],
    },
    {
      title: settings.storeName,
      links: [
        { label: "Our story", href: "/our-story" },
        { label: "Privacy policy", href: "/privacy" },
        { label: "Terms & conditions", href: "/terms" },
      ],
    },
  ];

  return (
    <footer className="grain bg-night text-cream">
      <div className="container-luxe relative z-[2] pb-10 pt-20 lg:pt-28">
        <div className="grid gap-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Link href="/" aria-label={`${settings.storeName} — home`} className="inline-block">
              <Wordmark name={settings.storeName} logoUrl={settings.logoUrl} className="text-[2.6rem] lg:text-[3.2rem]" />
            </Link>
            <p className="mt-6 max-w-sm text-sm leading-relaxed text-cream/75">{settings.description}</p>
            <div className="mt-10 max-w-md">
              <p className="eyebrow mb-4 text-gold">{newsletter.content.headline}</p>
              <NewsletterForm
                ctaLabel={newsletter.content.ctaLabel}
                consentText={newsletter.content.consentText}
                source="footer"
                tone="dark"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-6 lg:col-start-7">
            {columns.map((column) => (
              <nav key={column.title} aria-label={column.title}>
                <p className="eyebrow mb-6 text-gold">{column.title}</p>
                <ul className="space-y-3.5">
                  {column.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className="link-underline text-sm text-cream/80 transition-colors hover:text-cream">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-20 flex flex-col gap-8 border-t border-cream/15 pt-8 lg:flex-row lg:items-center lg:justify-between">
          <ul className="flex items-center gap-2">
            {socials.map(({ href, label, Icon }) => (
              <li key={label}>
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="flex size-11 items-center justify-center rounded-full border border-cream/20 text-cream/80 transition-colors duration-500 hover:border-gold hover:text-gold"
                >
                  <Icon size={17} />
                </a>
              </li>
            ))}
          </ul>
          <div className="flex flex-col gap-2 text-xs text-cream/60 lg:items-end">
            <p>
              © {year} {settings.storeName}. All rights reserved. Prices in Ghanaian cedis (GH₵). Payments secured by Paystack.
            </p>
            {brand.builtBy ? <p>Crafted by {brand.builtBy}</p> : null}
          </div>
        </div>
      </div>
    </footer>
  );
}
