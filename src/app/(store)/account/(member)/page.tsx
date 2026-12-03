import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PasswordForm, ProfileForm, ResendVerificationButton } from "@/components/account/AccountForms";
import { AccountSkeleton } from "@/components/account/AuthShell";
import { OrderRows } from "@/components/orders/OrderRows";
import { requireUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Overview" };

async function Overview() {
  const user = await requireUser("/account");
  const [profile, orders] = await Promise.all([
    db.customerProfile.findUnique({ where: { userId: user.id } }),
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 3,
      select: { id: true, orderNumber: true, createdAt: true, status: true, paymentStatus: true, total: true, _count: { select: { items: true } } },
    }),
  ]);
  const firstName = profile?.firstName || user.name?.split(" ")[0] || "";

  return (
    <div className="space-y-16">
      <header>
        <h1 className="font-serif text-5xl font-light">{firstName ? `Hello, ${firstName}.` : "Hello."}</h1>
        <p className="mt-3 text-muted">{user.email}</p>
        {!user.emailVerified ? (
          <div className="mt-6 border border-gold/40 bg-champagne/40 p-5 text-sm leading-relaxed">
            <p>Please confirm your email address. It keeps your account secure and links any earlier orders placed with this email.</p>
            <div className="mt-3">
              <ResendVerificationButton />
            </div>
          </div>
        ) : null}
      </header>

      <section aria-labelledby="recent-orders">
        <div className="mb-6 flex items-baseline justify-between">
          <h2 id="recent-orders" className="font-serif text-3xl">
            Recent orders
          </h2>
          {orders.length > 0 ? (
            <Link href="/account/orders" className="link-underline-static text-sm">
              View all
            </Link>
          ) : null}
        </div>
        <OrderRows orders={orders} />
      </section>

      <section aria-labelledby="details" className="grid gap-12 xl:grid-cols-2">
        <div>
          <h2 id="details" className="mb-6 font-serif text-3xl">
            Your details
          </h2>
          <ProfileForm
            profile={{
              firstName: profile?.firstName ?? "",
              lastName: profile?.lastName ?? "",
              phone: profile?.phone ?? "",
              marketingOptIn: profile?.marketingOptIn ?? false,
            }}
          />
        </div>
        <div>
          <h2 className="mb-6 font-serif text-3xl">Password</h2>
          <PasswordForm />
        </div>
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={<AccountSkeleton />}>
      <Overview />
    </Suspense>
  );
}
