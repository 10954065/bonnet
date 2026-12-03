import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AccountNav } from "@/components/account/AccountNav";

export const metadata: Metadata = {
  title: { default: "My account", template: "%s | My account" },
  robots: { index: false, follow: false },
};

/** Each page enforces sign-in itself (inside Suspense); this layout is static chrome only. */
export default function MemberLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container-luxe pb-24 pt-12 lg:pb-36 lg:pt-16">
      <p className="eyebrow mb-8 flex items-center gap-3 text-muted">
        <span aria-hidden="true" className="h-px w-8 bg-gold" />
        My account
      </p>
      <div className="grid gap-10 lg:grid-cols-12 lg:gap-16">
        <aside className="lg:col-span-3">
          <AccountNav />
        </aside>
        <div className="min-w-0 lg:col-span-9">{children}</div>
      </div>
    </div>
  );
}
