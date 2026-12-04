import type { Metadata } from "next";
import { Suspense } from "react";

import { PageIntro } from "@/components/editorial/PageIntro";
import { PersonalizeStudio, type StudioInitialState } from "@/components/personalize/PersonalizeStudio";
import { ButtonLink } from "@/components/ui/Button";
import { storeConfig } from "@/config/store";
import { getPersonalizableProducts } from "@/lib/catalog/queries";
import { getStoreSettings } from "@/lib/content/queries";
import { optionCodeSchema } from "@/lib/customization/options";
import {
  BAND_COLOURS,
  LETTERING_FONTS,
  MOTIFS,
  NAME_MAX_LENGTH,
  THREAD_COLOURS,
  normalizeName,
} from "@/lib/personalization/options";
import { whatsappLink } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Personalise your bonnet",
  description:
    "Design a handmade satin bonnet in 3D: choose the size, satin, pattern, lining and your embroidered name, turn it to see every side, and order as a guest.",
  alternates: { canonical: "/personalise" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** An option code from a shared link, or undefined. Whether it is offered is checked by the studio. */
function code(value: unknown): string | undefined {
  const parsed = optionCodeSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

function pick<T extends string>(value: unknown, allowed: readonly { id: T }[]): T | undefined {
  return typeof value === "string" ? allowed.find((entry) => entry.id === value)?.id : undefined;
}

/** Restores a shared design link. Every value is checked against the allowed options. */
function initialFrom(params: Awaited<SearchParams>): StudioInitialState {
  const name = typeof params.name === "string" ? normalizeName(params.name).slice(0, NAME_MAX_LENGTH) : undefined;
  return {
    productSlug: typeof params.product === "string" ? params.product.slice(0, 120) : undefined,
    variantId: typeof params.colour === "string" ? params.colour.slice(0, 40) : undefined,
    name,
    font: pick(params.font, LETTERING_FONTS),
    thread: pick(params.thread, THREAD_COLOURS),
    band: pick(params.band, BAND_COLOURS),
    motif: pick(params.motif, MOTIFS),
    size: code(params.size),
    lining: code(params.lining),
    pattern: code(params.pattern),
    extras:
      typeof params.extras === "string"
        ? params.extras
            .split(",")
            .slice(0, 8)
            .map(code)
            .filter((entry): entry is string => Boolean(entry))
        : undefined,
  };
}

async function Studio({ searchParams }: { searchParams: SearchParams }) {
  const [products, params, settings] = await Promise.all([getPersonalizableProducts(), searchParams, getStoreSettings()]);

  if (products.length === 0) {
    const whatsapp = whatsappLink(settings.whatsappNumber, `Hello ${settings.storeName}, I'd like a personalised bonnet.`);
    return (
      <div className="border border-line px-6 py-16 text-center">
        <p className="font-serif text-3xl italic">The studio is being restocked.</p>
        <p className="mx-auto mt-3 max-w-md text-sm text-muted">
          New satin is on its way. Message us and we&apos;ll make your personalised bonnet as soon as it arrives.
        </p>
        {whatsapp ? (
          <ButtonLink href={whatsapp} target="_blank" rel="noopener noreferrer" variant="outline" className="mt-8">
            Message us on WhatsApp
          </ButtonLink>
        ) : null}
      </div>
    );
  }

  return <PersonalizeStudio products={products} productionTime={storeConfig.personalization.productionTime} initial={initialFrom(params)} />;
}

function StudioSkeleton() {
  return (
    <div className="grid gap-10 lg:grid-cols-12 lg:gap-16" aria-busy="true">
      <div className="skeleton aspect-[640/600] lg:col-span-7" />
      <div className="space-y-6 lg:col-span-5">
        <div className="skeleton h-16" />
        <div className="skeleton h-28" />
        <div className="skeleton h-12 w-2/3" />
        <div className="skeleton h-12 w-2/3" />
      </div>
    </div>
  );
}

export default function PersonalisePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="container-luxe pb-28 pt-10 lg:pb-36 lg:pt-16">
      <PageIntro
        eyebrow="The personalisation studio"
        title="Make it yours."
        intro="Choose your satin, add a name and watch your bonnet come to life — then we make it by hand, just for you."
      />
      <div className="mt-10 lg:mt-14">
        <Suspense fallback={<StudioSkeleton />}>
          <Studio searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}
