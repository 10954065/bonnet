import type { Metadata } from "next";
import { after } from "next/server";
import { Suspense } from "react";

import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { PageIntro } from "@/components/editorial/PageIntro";
import { ButtonLink } from "@/components/ui/Button";
import { getSessionUser } from "@/lib/auth/session";
import { getCartView } from "@/lib/cart/service";
import { getDeliveryZones, getStoreSettings } from "@/lib/content/queries";
import { db } from "@/lib/db";
import { describeError, logger } from "@/lib/logger";
import { releaseExpiredReservations } from "@/lib/orders/service";
import { isPaystackConfigured } from "@/lib/payments/paystack";
import { whatsappLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Checkout",
  robots: { index: false, follow: false },
};

async function CheckoutContent() {
  const [user, cart, zones, settings] = await Promise.all([getSessionUser(), getCartView(), getDeliveryZones(), getStoreSettings()]);

  // Opportunistically free stock held by abandoned checkouts (also runs on a schedule).
  after(async () => {
    await releaseExpiredReservations(20).catch((error: unknown) => logger.warn("Reservation cleanup failed", describeError(error)));
  });

  if (cart.lines.length === 0) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <p className="font-serif text-4xl italic">Your bag is empty.</p>
        <ButtonLink href="/shop" size="lg" className="mt-10">
          Discover the collection
        </ButtonLink>
      </div>
    );
  }
  if (cart.hasIssues) {
    return (
      <div className="flex flex-col items-center py-24 text-center">
        <p className="font-serif text-3xl italic">Some items in your bag need attention.</p>
        <p className="mt-3 text-muted">An item may have sold out or changed. Please review your bag before checking out.</p>
        <ButtonLink href="/cart" size="lg" className="mt-10">
          Review your bag
        </ButtonLink>
      </div>
    );
  }

  let prefill = { email: "", firstName: "", lastName: "", phone: "", region: "", city: "", addressLine: "", instructions: "" };
  if (user) {
    const [profile, address] = await Promise.all([
      db.customerProfile.findUnique({ where: { userId: user.id } }),
      db.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }] }),
    ]);
    prefill = {
      email: user.email,
      firstName: address?.firstName ?? profile?.firstName ?? user.name?.split(" ")[0] ?? "",
      lastName: address?.lastName ?? profile?.lastName ?? "",
      phone: address?.phone ?? profile?.phone ?? "",
      region: address?.region ?? "",
      city: address?.city ?? "",
      addressLine: address?.addressLine ?? "",
      instructions: address?.instructions ?? "",
    };
  }

  return (
    <CheckoutForm
      cart={cart}
      zones={zones}
      pickup={{ enabled: settings.pickupEnabled, address: settings.pickupAddress }}
      prefill={prefill}
      isSignedIn={Boolean(user)}
      paymentsReady={isPaystackConfigured()}
      whatsappUrl={whatsappLink(settings.whatsappNumber, `Hello ${settings.storeName}, I'd like to place an order.`)}
    />
  );
}

export default function CheckoutPage() {
  return (
    <div className="container-luxe pb-24 pt-12 lg:pb-36 lg:pt-16">
      <PageIntro eyebrow="Secure checkout" title="Checkout" />
      <div className="mt-10 lg:mt-14">
        <Suspense
          fallback={
            <div className="grid gap-10 lg:grid-cols-12" aria-busy="true">
              <div className="space-y-4 lg:col-span-7">
                <div className="skeleton h-12 w-1/2" />
                <div className="skeleton h-40" />
              </div>
              <div className="skeleton h-80 lg:col-span-5" />
            </div>
          }
        >
          <CheckoutContent />
        </Suspense>
      </div>
    </div>
  );
}
