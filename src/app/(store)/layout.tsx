import type { ReactNode } from "react";

import { CartButton } from "@/components/cart/CartButton";
import { CartDrawer } from "@/components/cart/CartDrawer";
import { StorefrontProvider } from "@/components/cart/StorefrontProvider";
import { Toaster } from "@/components/cart/Toaster";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { SiteHeader } from "@/components/navigation/SiteHeader";
import { getNavigation } from "@/lib/catalog/queries";
import { getStoreSettings } from "@/lib/content/queries";
import { whatsappLink } from "@/lib/utils";

/** Without JavaScript, scroll-reveal content must still be visible. */
const noScriptStyles =
  "[data-reveal],[data-reveal] *{opacity:1!important;transform:none!important;clip-path:none!important;filter:none!important}";

export default async function StoreLayout({ children }: { children: ReactNode }) {
  const [settings, navigation] = await Promise.all([getStoreSettings(), getNavigation()]);

  return (
    <MotionProvider>
      <StorefrontProvider>
      <noscript>
        <style>{noScriptStyles}</style>
      </noscript>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:bg-espresso focus:px-5 focus:py-3 focus:text-sm focus:text-cream"
      >
        Skip to content
      </a>
      {settings.announcementEnabled && settings.announcementMessages.length > 0 ? (
        <AnnouncementBar messages={settings.announcementMessages} />
      ) : null}
      <SiteHeader
        storeName={settings.storeName}
        logoUrl={settings.logoUrl}
        categories={navigation.categories}
        collections={navigation.collections}
        whatsappUrl={whatsappLink(settings.whatsappNumber)}
        instagramUrl={settings.instagramUrl}
        cartSlot={<CartButton />}
      />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <WhatsAppButton />
      <CartDrawer />
      <Toaster />
      </StorefrontProvider>
    </MotionProvider>
  );
}
