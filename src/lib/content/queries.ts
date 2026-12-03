import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import { brand } from "@/config/brand";
import { storeConfig } from "@/config/store";
import { TAGS } from "@/lib/cache-tags";
import { db } from "@/lib/db";
import { toPesewas } from "@/lib/money";

import { defaultContent } from "./defaults";
import { SECTION_KEYS, sectionSchemas, type SectionContent, type SectionKey } from "./schemas";

export interface StoreSettingsData {
  storeName: string;
  descriptor: string;
  tagline: string;
  description: string;
  logoUrl: string | null;
  currency: string;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsappNumber: string | null;
  businessAddress: string | null;
  instagramUrl: string | null;
  tiktokUrl: string | null;
  facebookUrl: string | null;
  announcementEnabled: boolean;
  announcementMessages: string[];
  freeDeliveryThresholdPesewas: number | null;
  pickupEnabled: boolean;
  pickupAddress: string | null;
  taxEnabled: boolean;
  taxRate: number;
  taxInclusive: boolean;
  taxLabel: string | null;
}

const fallbackSettings: StoreSettingsData = {
  storeName: brand.name,
  descriptor: brand.descriptor,
  tagline: brand.tagline,
  description: brand.description,
  logoUrl: brand.logoUrl,
  currency: storeConfig.currency,
  contactEmail: brand.contact.email,
  contactPhone: brand.contact.phone,
  whatsappNumber: brand.contact.whatsapp,
  businessAddress: brand.contact.address,
  instagramUrl: brand.social.instagram,
  tiktokUrl: brand.social.tiktok,
  facebookUrl: brand.social.facebook,
  announcementEnabled: true,
  announcementMessages: [...brand.announcements],
  freeDeliveryThresholdPesewas: storeConfig.delivery.freeDeliveryThreshold * 100,
  pickupEnabled: true,
  pickupAddress: null,
  taxEnabled: false,
  taxRate: 0,
  taxInclusive: true,
  taxLabel: null,
};

/** Store-wide settings (single row), falling back to brand defaults before seeding. */
export async function getStoreSettings(): Promise<StoreSettingsData> {
  "use cache";
  cacheTag(TAGS.settings);
  cacheLife("hours");

  const row = await db.storeSettings.findUnique({ where: { id: "default" } });
  if (!row) return fallbackSettings;

  return {
    storeName: row.storeName,
    descriptor: row.descriptor ?? fallbackSettings.descriptor,
    tagline: row.tagline ?? fallbackSettings.tagline,
    description: row.description ?? fallbackSettings.description,
    logoUrl: row.logoUrl,
    currency: row.currency,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    whatsappNumber: row.whatsappNumber,
    businessAddress: row.businessAddress,
    instagramUrl: row.instagramUrl,
    tiktokUrl: row.tiktokUrl,
    facebookUrl: row.facebookUrl,
    announcementEnabled: row.announcementEnabled,
    announcementMessages: row.announcementMessages.filter((message) => message.trim().length > 0),
    freeDeliveryThresholdPesewas:
      row.freeDeliveryThreshold === null ? null : toPesewas(row.freeDeliveryThreshold),
    pickupEnabled: row.pickupEnabled,
    pickupAddress: row.pickupAddress,
    taxEnabled: row.taxEnabled,
    taxRate: Number(row.taxRate),
    taxInclusive: row.taxInclusive,
    taxLabel: row.taxLabel,
  };
}

export type SectionEntry<K extends SectionKey> = {
  key: K;
  isEnabled: boolean;
  sortOrder: number;
  content: SectionContent<K>;
};

export type SectionMap = { [K in SectionKey]: SectionEntry<K> };

/**
 * All editable sections, validated. Any missing or invalid section falls back
 * to its default so a bad edit can never take the storefront down.
 */
export async function getSections(): Promise<SectionMap> {
  "use cache";
  cacheTag(TAGS.content);
  cacheLife("hours");

  const rows = await db.homepageSection.findMany();
  const byKey = new Map(rows.map((row) => [row.key, row]));

  const entries = SECTION_KEYS.map((key, index) => {
    const row = byKey.get(key);
    const parsed = row ? sectionSchemas[key].safeParse(row.content) : null;
    return [
      key,
      {
        key,
        isEnabled: row?.isEnabled ?? true,
        sortOrder: row?.sortOrder ?? index,
        content: parsed?.success ? parsed.data : defaultContent[key],
      },
    ] as const;
  });

  return Object.fromEntries(entries) as SectionMap;
}

export async function getSection<K extends SectionKey>(key: K): Promise<SectionEntry<K>> {
  const sections = await getSections();
  return sections[key];
}

export interface DeliveryZoneData {
  region: string;
  method: "LOCAL" | "NATIONWIDE" | "PICKUP";
  feePesewas: number;
  etaLabel: string | null;
}

export async function getDeliveryZones(): Promise<DeliveryZoneData[]> {
  "use cache";
  cacheTag(TAGS.delivery);
  cacheLife("hours");

  const zones = await db.deliveryZone.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { region: "asc" }],
  });
  return zones.map((zone) => ({
    region: zone.region,
    method: zone.method,
    feePesewas: toPesewas(zone.fee),
    etaLabel: zone.etaLabel,
  }));
}
