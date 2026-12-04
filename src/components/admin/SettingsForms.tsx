"use client";

import { useActionState, useState, type ReactNode } from "react";

import { ImageManager } from "@/components/admin/ImageManager";
import { AdminField, FormNotice, Panel, adminButton, adminInput, adminTextarea } from "@/components/admin/ui";
import { IDLE } from "@/lib/admin/form";
import { saveDeliveryZones, saveSettings, setTeamRole } from "@/lib/admin/settings-actions";

export interface SettingsValues {
  storeName: string;
  descriptor: string;
  tagline: string;
  description: string;
  logoUrl: string;
  contactEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  businessAddress: string;
  instagramUrl: string;
  tiktokUrl: string;
  facebookUrl: string;
  announcementEnabled: boolean;
  announcementMessages: string;
  freeDeliveryThreshold: string;
  pickupEnabled: boolean;
  pickupAddress: string;
  taxEnabled: boolean;
  taxRate: string;
  taxInclusive: boolean;
  taxLabel: string;
}

function Grid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2">{children}</div>;
}

export function SettingsForm({ initial }: { initial: SettingsValues }) {
  const [state, action, pending] = useActionState(saveSettings, IDLE);
  const [logo, setLogo] = useState(initial.logoUrl);
  const error = (key: string) => (state.status === "error" ? state.fieldErrors?.[key] : undefined);
  const text = (key: keyof SettingsValues, label: string, hint?: string, type = "text") => (
    <AdminField label={label} htmlFor={key} error={error(key)} hint={hint}>
      <input id={key} name={key} type={type} defaultValue={String(initial[key])} className={adminInput} />
    </AdminField>
  );

  return (
    <form action={action} className="space-y-6">
      <FormNotice state={state} />
      <input type="hidden" name="logoUrl" value={logo} />
      <Panel title="Brand">
        <div className="space-y-5">
          <Grid>
            {text("storeName", "Store name")}
            {text("descriptor", "Descriptor", "Shown after the name in search results.")}
          </Grid>
          {text("tagline", "Tagline")}
          <AdminField label="Description" htmlFor="description" error={error("description")} hint="Used for search engines and social sharing.">
            <textarea id="description" name="description" defaultValue={initial.description} className={`${adminTextarea} min-h-20`} />
          </AdminField>
          <div>
            <p className="mb-1.5 text-[0.7rem] font-medium uppercase tracking-[0.14em] text-espresso/75">Logo (optional)</p>
            <ImageManager images={logo ? [{ url: logo, alt: initial.storeName }] : []} onChange={(images) => setLogo(images[0]?.url ?? "")} defaultAlt={initial.storeName} max={1} />
            <p className="mt-1 text-xs text-muted">Without a logo, the elegant typographic wordmark is used.</p>
          </div>
        </div>
      </Panel>

      <Panel title="Contact & social">
        <div className="space-y-5">
          <Grid>
            {text("contactEmail", "Contact email", undefined, "email")}
            {text("contactPhone", "Phone")}
          </Grid>
          <Grid>
            {text("whatsappNumber", "WhatsApp number", "International format, e.g. 233241234567.")}
            {text("businessAddress", "Address")}
          </Grid>
          <Grid>
            {text("instagramUrl", "Instagram link")}
            {text("tiktokUrl", "TikTok link")}
          </Grid>
          {text("facebookUrl", "Facebook link")}
        </div>
      </Panel>

      <Panel title="Announcement bar">
        <div className="space-y-4">
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="announcementEnabled" defaultChecked={initial.announcementEnabled} className="size-4 accent-espresso" /> Show the announcement bar
          </label>
          <AdminField label="Messages" htmlFor="announcementMessages" error={error("announcementMessages")} hint="One per line — they rotate. Up to 5.">
            <textarea id="announcementMessages" name="announcementMessages" defaultValue={initial.announcementMessages} className={`${adminTextarea} min-h-24`} />
          </AdminField>
        </div>
      </Panel>

      <Panel title="Delivery, pickup & tax">
        <div className="space-y-5">
          {text("freeDeliveryThreshold", "Free delivery over (GH₵)", "Leave empty to always charge delivery.")}
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="pickupEnabled" defaultChecked={initial.pickupEnabled} className="size-4 accent-espresso" /> Offer free pickup
          </label>
          <AdminField label="Pickup details" htmlFor="pickupAddress" error={error("pickupAddress")}>
            <textarea id="pickupAddress" name="pickupAddress" defaultValue={initial.pickupAddress} className={`${adminTextarea} min-h-16`} />
          </AdminField>
          <div className="grid gap-5 border-t border-line pt-5 sm:grid-cols-3">
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name="taxEnabled" defaultChecked={initial.taxEnabled} className="size-4 accent-espresso" /> Charge tax
            </label>
            {text("taxRate", "Rate (%)")}
            {text("taxLabel", "Label", "e.g. VAT")}
          </div>
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" name="taxInclusive" defaultChecked={initial.taxInclusive} className="size-4 accent-espresso" /> Prices already include tax
          </label>
        </div>
      </Panel>

      <div className="sticky bottom-0 z-10 -mx-4 flex justify-end border-t border-line bg-ivory/95 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8 lg:-mx-12 lg:px-12">
        <button type="submit" className={adminButton} disabled={pending}>
          {pending ? "Saving…" : "Save settings"}
        </button>
      </div>
    </form>
  );
}

export interface ZoneRow {
  id: string;
  region: string;
  method: "LOCAL" | "NATIONWIDE";
  fee: string;
  etaLabel: string;
  isActive: boolean;
}

export function DeliveryZonesForm({ zones: initial }: { zones: ZoneRow[] }) {
  const [zones, setZones] = useState(initial);
  const [state, action, pending] = useActionState(saveDeliveryZones, IDLE);
  const update = (id: string, patch: Partial<ZoneRow>) => setZones((rows) => rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <form action={action} className="space-y-4">
      <FormNotice state={state} />
      <input type="hidden" name="zones" value={JSON.stringify(zones.map((zone) => ({ id: zone.id, method: zone.method, fee: zone.fee, etaLabel: zone.etaLabel, isActive: zone.isActive })))} />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="text-left text-[0.66rem] uppercase tracking-[0.12em] text-muted">
            <tr>
              <th className="pb-2 font-medium">Region</th>
              <th className="pb-2 font-medium">Type</th>
              <th className="pb-2 font-medium">Fee (GH₵)</th>
              <th className="pb-2 font-medium">Delivery time</th>
              <th className="pb-2 font-medium">Deliver here</th>
            </tr>
          </thead>
          <tbody>
            {zones.map((zone) => (
              <tr key={zone.id} className="border-t border-line/60">
                <td className="py-2 pr-3">{zone.region}</td>
                <td className="py-2 pr-3">
                  <select value={zone.method} onChange={(event) => update(zone.id, { method: event.target.value as ZoneRow["method"] })} aria-label={`${zone.region} type`} className={`${adminInput} h-9`}>
                    <option value="LOCAL">Local</option>
                    <option value="NATIONWIDE">Nationwide</option>
                  </select>
                </td>
                <td className="py-2 pr-3">
                  <input value={zone.fee} onChange={(event) => update(zone.id, { fee: event.target.value })} inputMode="decimal" aria-label={`${zone.region} fee`} className={`${adminInput} h-9 w-24`} />
                </td>
                <td className="py-2 pr-3">
                  <input value={zone.etaLabel} onChange={(event) => update(zone.id, { etaLabel: event.target.value })} aria-label={`${zone.region} delivery time`} className={`${adminInput} h-9`} />
                </td>
                <td className="py-2 text-center">
                  <input type="checkbox" checked={zone.isActive} onChange={(event) => update(zone.id, { isActive: event.target.checked })} aria-label={`Deliver to ${zone.region}`} className="size-4 accent-espresso" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="submit" className={adminButton} disabled={pending}>
        {pending ? "Saving…" : "Save delivery fees"}
      </button>
    </form>
  );
}

export function TeamForm() {
  const [state, action, pending] = useActionState(setTeamRole, IDLE);
  return (
    <form action={action} className="space-y-4">
      <FormNotice state={state} />
      <div className="grid gap-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <AdminField label="Account email" htmlFor="team-email" error={state.status === "error" ? state.fieldErrors?.email : undefined}>
          <input id="team-email" name="email" type="email" className={adminInput} />
        </AdminField>
        <AdminField label="Access" htmlFor="team-role">
          <select id="team-role" name="role" defaultValue="STAFF" className={adminInput}>
            <option value="STAFF">Staff — orders & catalogue</option>
            <option value="ADMIN">Admin — everything</option>
            <option value="CUSTOMER">Remove access</option>
          </select>
        </AdminField>
        <button type="submit" className={adminButton} disabled={pending}>
          {pending ? "Saving…" : "Update"}
        </button>
      </div>
    </form>
  );
}
