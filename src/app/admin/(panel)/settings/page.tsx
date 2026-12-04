import type { Metadata } from "next";
import { Suspense } from "react";

import { DeliveryZonesForm, SettingsForm, TeamForm } from "@/components/admin/SettingsForms";
import { AdminPageHeader, AdminSkeleton, Panel, StatusBadge } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = { title: "Settings & delivery" };

const decimal = (value: { toString(): string } | null) => (value === null ? "" : Number(value.toString()).toString());

async function Settings() {
  const user = await requireAdmin("/admin/settings");
  const [settings, zones, team] = await Promise.all([
    db.storeSettings.findUnique({ where: { id: "default" } }),
    db.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { region: "asc" }] }),
    db.user.findMany({ where: { role: { in: ["STAFF", "ADMIN"] } }, orderBy: { createdAt: "asc" }, select: { id: true, email: true, name: true, role: true, lastLoginAt: true } }),
  ]);

  return (
    <div className="space-y-10">
      <SettingsForm
        initial={{
          storeName: settings?.storeName ?? "",
          descriptor: settings?.descriptor ?? "",
          tagline: settings?.tagline ?? "",
          description: settings?.description ?? "",
          logoUrl: settings?.logoUrl ?? "",
          contactEmail: settings?.contactEmail ?? "",
          contactPhone: settings?.contactPhone ?? "",
          whatsappNumber: settings?.whatsappNumber ?? "",
          businessAddress: settings?.businessAddress ?? "",
          instagramUrl: settings?.instagramUrl ?? "",
          tiktokUrl: settings?.tiktokUrl ?? "",
          facebookUrl: settings?.facebookUrl ?? "",
          announcementEnabled: settings?.announcementEnabled ?? true,
          announcementMessages: (settings?.announcementMessages ?? []).join("\n"),
          freeDeliveryThreshold: decimal(settings?.freeDeliveryThreshold ?? null),
          pickupEnabled: settings?.pickupEnabled ?? true,
          pickupAddress: settings?.pickupAddress ?? "",
          taxEnabled: settings?.taxEnabled ?? false,
          taxRate: decimal(settings?.taxRate ?? null) || "0",
          taxInclusive: settings?.taxInclusive ?? true,
          taxLabel: settings?.taxLabel ?? "",
        }}
      />

      <Panel title="Delivery fees by region">
        <p className="-mt-1 mb-5 text-xs text-muted">What customers pay at checkout for each of Ghana&apos;s 16 regions. Untick a region to stop delivering there.</p>
        <DeliveryZonesForm
          zones={zones.map((zone) => ({
            id: zone.id,
            region: zone.region,
            method: zone.method === "PICKUP" ? "LOCAL" : zone.method,
            fee: decimal(zone.fee),
            etaLabel: zone.etaLabel ?? "",
            isActive: zone.isActive,
          }))}
        />
      </Panel>

      <Panel title="Team">
        <ul className="mb-6 divide-y divide-line text-sm">
          {team.map((member) => (
            <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
              <span>
                <span className="font-medium">{member.name ?? member.email}</span>
                <span className="ml-2 text-xs text-muted">
                  {member.email}
                  {member.id === user.id ? " · you" : ""}
                </span>
              </span>
              <span className="flex items-center gap-3 text-xs text-muted">
                {member.lastLoginAt ? `Last seen ${formatDate(member.lastLoginAt)}` : null}
                <StatusBadge status={member.role === "ADMIN" ? "PAID" : "SHIPPED"} label={member.role === "ADMIN" ? "Admin" : "Staff"} />
              </span>
            </li>
          ))}
        </ul>
        <p className="mb-4 text-xs text-muted">To add someone, ask them to create a customer account on the shop, then grant access here. Staff can manage orders, products and content; admins can also change settings, discounts and the team.</p>
        <TeamForm />
      </Panel>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <>
      <AdminPageHeader eyebrow="Store" title="Settings & delivery" description="Brand details, contact links, delivery fees, tax and team access." />
      <Suspense fallback={<AdminSkeleton />}>
        <Settings />
      </Suspense>
    </>
  );
}
