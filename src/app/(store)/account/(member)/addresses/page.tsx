import type { Metadata } from "next";
import { Suspense } from "react";

import { EditableAddress, NewAddress } from "@/components/account/AccountForms";
import { AccountSkeleton } from "@/components/account/AuthShell";
import { requireUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Addresses" };

async function Addresses() {
  const user = await requireUser("/account/addresses");
  const addresses = await db.address.findMany({
    where: { userId: user.id },
    orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
  });

  return (
    <div className="space-y-10">
      {addresses.length === 0 ? (
        <p className="text-muted">You haven&apos;t saved an address yet. Addresses you save here are offered at checkout.</p>
      ) : (
        <ul className="grid gap-6 md:grid-cols-2">
          {addresses.map((address) => (
            <li key={address.id} className="border border-line p-6">
              <EditableAddress
                address={address}
                summary={
                  <div className="text-sm leading-relaxed text-espresso/85">
                    <p className="mb-2 flex items-center gap-3">
                      <span className="font-serif text-xl text-espresso">{address.label || `${address.firstName} ${address.lastName}`}</span>
                      {address.isDefault ? <span className="eyebrow text-gold-deep">Default</span> : null}
                    </p>
                    <p>
                      {address.firstName} {address.lastName} · {address.phone}
                    </p>
                    <p>{address.addressLine}</p>
                    <p>
                      {address.city}, {address.region}
                    </p>
                    {address.instructions ? <p className="mt-1 text-muted">{address.instructions}</p> : null}
                  </div>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {addresses.length < 10 ? <NewAddress /> : null}
    </div>
  );
}

export default function AddressesPage() {
  return (
    <div>
      <h1 className="mb-8 font-serif text-5xl font-light">Addresses</h1>
      <Suspense fallback={<AccountSkeleton />}>
        <Addresses />
      </Suspense>
    </div>
  );
}
