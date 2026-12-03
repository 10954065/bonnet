"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import { useStorefront } from "@/components/cart/StorefrontProvider";
import { QuantityStepper } from "@/components/cart/QuantityStepper";
import { Button } from "@/components/ui/Button";
import type { PersonalizableProduct } from "@/lib/catalog/types";
import { formatMoney } from "@/lib/money";
import {
  BAND_COLOURS,
  DEFAULT_PERSONALIZATION,
  LETTERING_FONTS,
  MOTIFS,
  NAME_MAX_LENGTH,
  THREAD_COLOURS,
  nameSchema,
  type BandColourId,
  type LetteringFontId,
  type MotifId,
  type ThreadColourId,
} from "@/lib/personalization/options";
import { cn } from "@/lib/utils";

import { BonnetPreview } from "./BonnetPreview";
import { LETTERING_STYLES, letteringFontVariables } from "./fonts";
import { MotifShape } from "./motifs";
import { OptionTile, StepHeading, Swatch } from "./StudioControls";

export interface StudioInitialState {
  productSlug?: string;
  variantId?: string;
  name?: string;
  font?: LetteringFontId;
  thread?: ThreadColourId;
  band?: BandColourId;
  motif?: MotifId;
}

function threadSwatch(hex: string, metallic: boolean): string {
  return metallic ? `linear-gradient(145deg, #ffffffcc 0%, ${hex} 38%, ${hex} 62%, #00000040 100%)` : hex;
}

function firstAvailable(product: PersonalizableProduct) {
  return product.variants.find((variant) => variant.available > 0) ?? product.variants[0];
}

export function PersonalizeStudio({
  products,
  productionTime,
  initial,
}: {
  products: PersonalizableProduct[];
  productionTime: string;
  initial: StudioInitialState;
}) {
  const { addPersonalizedItem, pending } = useStorefront();

  const [productId, setProductId] = useState(
    () => (products.find((product) => product.slug === initial.productSlug) ?? products[0]).id,
  );
  const product = products.find((entry) => entry.id === productId) ?? products[0];
  const [variantChoice, setVariantChoice] = useState<string | undefined>(initial.variantId);
  const variant = product.variants.find((entry) => entry.id === variantChoice) ?? firstAvailable(product);

  const [name, setName] = useState(initial.name ?? "");
  const [touched, setTouched] = useState(Boolean(initial.name));
  const [font, setFont] = useState<LetteringFontId>(initial.font ?? DEFAULT_PERSONALIZATION.font);
  const [thread, setThread] = useState<ThreadColourId>(initial.thread ?? DEFAULT_PERSONALIZATION.thread);
  const [band, setBand] = useState<BandColourId>(initial.band ?? DEFAULT_PERSONALIZATION.band);
  const [motif, setMotif] = useState<MotifId>(initial.motif ?? DEFAULT_PERSONALIZATION.motif);
  const [quantity, setQuantity] = useState(1);
  const [copied, setCopied] = useState(false);

  const nameCheck = useMemo(() => nameSchema.safeParse(name), [name]);
  const nameError = touched && !nameCheck.success ? nameCheck.error.issues[0]?.message : undefined;
  const soldOut = !variant || variant.available <= 0;
  const unitPesewas = (variant?.pricePesewas ?? 0) + product.feePesewas;
  const sampleName = nameCheck.success ? nameCheck.data : "Ama";

  // Keep the design in the address bar so it can be shared or revisited.
  useEffect(() => {
    const params = new URLSearchParams();
    params.set("product", product.slug);
    if (variant) params.set("colour", variant.id);
    if (name.trim()) params.set("name", name.trim());
    params.set("font", font);
    params.set("thread", thread);
    params.set("band", band);
    params.set("motif", motif);
    const timer = window.setTimeout(() => {
      window.history.replaceState(null, "", `${window.location.pathname}?${params.toString()}`);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [product.slug, variant, name, font, thread, band, motif]);

  async function handleAdd() {
    setTouched(true);
    if (!nameCheck.success || !variant || soldOut) return;
    await addPersonalizedItem(variant.id, quantity, { name: nameCheck.data, font, thread, band, motif });
  }

  async function handleShare() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: "My personalised bonnet", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Share sheet dismissed or clipboard blocked — nothing to do.
    }
  }

  const design = { satinHex: variant?.colorHex ?? null, name: nameCheck.success ? nameCheck.data : name, font, thread, band, motif };
  const threadLabel = THREAD_COLOURS.find((entry) => entry.id === thread)?.label;
  const bandLabel = BAND_COLOURS.find((entry) => entry.id === band)?.label;

  return (
    <div className={cn("grid gap-10 lg:grid-cols-12 lg:gap-16", letteringFontVariables)}>
      {/* Preview stage */}
      {/* On phones the whole column sticks so the bonnet stays in view while choosing; on desktop the inner stage sticks. */}
      <div className="sticky top-16 z-20 -mx-4 self-start bg-ivory/95 px-4 pb-3 pt-2 backdrop-blur-sm sm:mx-0 sm:px-0 lg:static lg:col-span-7 lg:self-stretch lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <div className="lg:sticky lg:top-28">
          <div className="relative overflow-hidden border border-line bg-[radial-gradient(ellipse_at_50%_38%,#fffdf9_0%,#f4ede3_55%,#e9dfd1_100%)]">
            <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 opacity-40" />
            <p className="eyebrow absolute left-5 top-5 hidden text-muted sm:block">Live preview</p>
            <div className="mx-auto w-full max-w-[720px] px-6 pt-3 sm:pt-6 lg:px-10 lg:pt-12">
              <BonnetPreview design={design} className="mx-auto max-h-[26svh] w-auto lg:max-h-none lg:w-full" />
            </div>
            <div className="relative flex items-center justify-between gap-4 border-t border-line/70 bg-ivory/60 px-4 py-2 text-xs text-muted sm:px-5 sm:py-3">
              <span className="truncate">
                {product.name} · {variant?.name ?? "—"}
              </span>
              <button type="button" onClick={handleShare} className="shrink-0 underline-offset-4 hover:text-espresso hover:underline">
                {copied ? "Link copied" : "Share design"}
              </button>
            </div>
          </div>
          <p className="mt-3 hidden text-xs leading-relaxed text-muted lg:block">
            A digital illustration of your design. Every bonnet is made by hand, so lettering size and placement may vary very
            slightly on the finished piece.
          </p>
        </div>
      </div>

      {/* Choices */}
      <div className="space-y-11 lg:col-span-5">
        {products.length > 1 ? (
          <fieldset>
            <legend className="sr-only">Choose your bonnet</legend>
            <StepHeading index={0} title="The bonnet" value={product.name} />
            <div className="grid grid-cols-2 gap-3">
              {products.map((entry) => (
                <OptionTile
                  key={entry.id}
                  name="product"
                  value={entry.id}
                  checked={entry.id === product.id}
                  label={entry.name}
                  onSelect={(value) => {
                    setProductId(value);
                    setVariantChoice(undefined);
                  }}
                  className="items-stretch p-2 text-left"
                >
                  <span className="relative block aspect-square overflow-hidden bg-sand">
                    {entry.imageUrl ? <Image src={entry.imageUrl} alt="" fill sizes="160px" className="object-cover" /> : null}
                  </span>
                  <span className="mt-2 block px-1 font-serif text-base leading-tight">{entry.name}</span>
                </OptionTile>
              ))}
            </div>
          </fieldset>
        ) : null}

        <div>
          <StepHeading index={1} title="Your name" value={`${name.trim().length}/${NAME_MAX_LENGTH}`} />
          <input
            id="studio-name"
            value={name}
            maxLength={NAME_MAX_LENGTH + 4}
            onChange={(event) => setName(event.target.value)}
            onBlur={() => setTouched(true)}
            placeholder="Type a name"
            autoComplete="off"
            autoCapitalize="words"
            spellCheck={false}
            aria-label="Name for your bonnet"
            aria-invalid={Boolean(nameError)}
            aria-describedby="studio-name-help"
            data-testid="studio-name"
            className="h-16 w-full border-b border-espresso/30 bg-transparent font-serif text-3xl font-light outline-none transition-colors placeholder:text-taupe/60 focus:border-espresso aria-invalid:border-danger"
          />
          <p id="studio-name-help" className={cn("mt-2 text-xs", nameError ? "text-danger" : "text-muted")} role={nameError ? "alert" : undefined}>
            {nameError ?? "Up to 12 characters — a name, nickname or initials."}
          </p>
        </div>

        <fieldset>
          <legend className="sr-only">Lettering style</legend>
          <StepHeading index={2} title="Lettering" value={LETTERING_FONTS.find((entry) => entry.id === font)?.label} />
          <div className="grid grid-cols-2 gap-3">
            {LETTERING_FONTS.map((entry) => {
              const style = LETTERING_STYLES[entry.id];
              return (
                <OptionTile key={entry.id} name="font" value={entry.id} checked={font === entry.id} label={`${entry.label} lettering`} onSelect={(value) => setFont(value as LetteringFontId)}>
                  <span
                    className="block w-full truncate leading-tight text-espresso"
                    style={{
                      fontFamily: style.fontFamily,
                      fontWeight: style.fontWeight,
                      letterSpacing: style.letterSpacing,
                      fontSize: style.uppercase ? "1.05rem" : "1.7rem",
                      textTransform: style.uppercase ? "uppercase" : "none",
                    }}
                  >
                    {sampleName}
                  </span>
                  <span className="mt-1.5 text-[0.68rem] uppercase tracking-[0.16em] text-muted">{entry.label}</span>
                </OptionTile>
              );
            })}
          </div>
        </fieldset>

        <fieldset>
          <legend className="sr-only">Lettering colour</legend>
          <StepHeading index={3} title="Lettering colour" value={threadLabel} />
          <div className="flex flex-wrap gap-2.5">
            {THREAD_COLOURS.map((entry) => (
              <Swatch
                key={entry.id}
                name="thread"
                value={entry.id}
                checked={thread === entry.id}
                label={entry.label}
                fill={threadSwatch(entry.hex, entry.metallic)}
                onSelect={(value) => setThread(value as ThreadColourId)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="sr-only">Satin colour</legend>
          <StepHeading index={4} title="Satin colour" value={variant ? `${variant.name}${variant.available <= 0 ? " — sold out" : ""}` : undefined} />
          <div className="flex flex-wrap gap-2.5">
            {product.variants.map((entry) => (
              <Swatch
                key={entry.id}
                name="satin"
                value={entry.id}
                checked={variant?.id === entry.id}
                label={`${entry.name}${entry.available <= 0 ? " (sold out)" : ""}`}
                fill={entry.colorHex ?? "#C9A9A6"}
                disabled={entry.available <= 0}
                onSelect={setVariantChoice}
              />
            ))}
          </div>
          {variant?.lowStock && variant.available > 0 ? <p className="mt-3 text-xs text-gold-deep">Only a few left in this colour.</p> : null}
        </fieldset>

        <fieldset>
          <legend className="sr-only">Band colour</legend>
          <StepHeading index={5} title="Band" value={bandLabel} />
          <div className="flex flex-wrap gap-2.5">
            {BAND_COLOURS.map((entry) => (
              <Swatch
                key={entry.id}
                name="band"
                value={entry.id}
                checked={band === entry.id}
                label={entry.label}
                fill={entry.hex ?? `linear-gradient(135deg, ${variant?.colorHex ?? "#C9A9A6"} 50%, #00000055 50%)`}
                onSelect={(value) => setBand(value as BandColourId)}
              />
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="sr-only">Motif</legend>
          <StepHeading index={6} title="A little motif" value={MOTIFS.find((entry) => entry.id === motif)?.label} />
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-6 lg:grid-cols-3 xl:grid-cols-6">
            {MOTIFS.map((entry) => (
              <OptionTile key={entry.id} name="motif" value={entry.id} checked={motif === entry.id} label={entry.label} onSelect={(value) => setMotif(value as MotifId)} className="py-3">
                <svg viewBox="0 0 100 100" aria-hidden="true" className="size-7">
                  {entry.id === "none" ? (
                    <path d="M20 80 L80 20" stroke="currentColor" strokeWidth="5" strokeLinecap="round" className="text-taupe" />
                  ) : (
                    <MotifShape motif={entry.id} fill="#261C18" detail="#F8F5F0" />
                  )}
                </svg>
                <span className="mt-1.5 text-[0.62rem] uppercase tracking-[0.14em] text-muted">{entry.id === "none" ? "None" : entry.label}</span>
              </OptionTile>
            ))}
          </div>
        </fieldset>

        <div className="border-t border-line pt-8">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">{product.name}</dt>
              <dd className="tabular-nums">{formatMoney(variant?.pricePesewas ?? 0)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Personalisation</dt>
              <dd className="tabular-nums">{product.feePesewas === 0 ? "Complimentary" : formatMoney(product.feePesewas)}</dd>
            </div>
            <div className="flex justify-between border-t border-line pt-3 text-base">
              <dt>Total{quantity > 1 ? ` (${quantity})` : ""}</dt>
              <dd className="font-medium tabular-nums" data-testid="studio-total">
                {formatMoney(unitPesewas * quantity)}
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex items-center gap-3">
            <QuantityStepper
              label="Quantity"
              value={quantity}
              max={Math.max(1, variant?.available ?? 1)}
              disabled={soldOut}
              onChange={setQuantity}
            />
            <Button size="lg" className="flex-1" disabled={pending || soldOut} onClick={() => void handleAdd()} data-testid="studio-add">
              {soldOut ? "Sold out in this colour" : pending ? "Adding…" : "Add to bag"}
            </Button>
          </div>
          <ul className="mt-6 space-y-2 text-xs leading-relaxed text-muted">
            <li>Handmade to order — ready to dispatch in {productionTime}.</li>
            <li>Personalised pieces are made just for you, so they can&apos;t be returned unless faulty.</li>
            <li>No account needed — check out as a guest.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
