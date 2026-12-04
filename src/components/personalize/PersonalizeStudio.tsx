"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

type StepId = "bonnet" | "size" | "satin" | "pattern" | "lining" | "band" | "name" | "lettering" | "thread" | "motif" | "extras";

import { useStorefront } from "@/components/cart/StorefrontProvider";
import type { PersonalizableProduct } from "@/lib/catalog/types";
import { describeSizeFit, type OptionKind, type StudioOption } from "@/lib/customization/options";
import { studioHref } from "@/lib/customization/studio-url";
import { DEFAULT_PERSONALIZATION, nameSchema, type BandColourId, type LetteringFontId, type MotifId, type ThreadColourId } from "@/lib/personalization/options";
import { cn } from "@/lib/utils";

import { BandStep, LetteringStep, MotifStep, NameStep, ThreadStep } from "./EmbroiderySteps";
import { letteringFontVariables } from "./fonts";
import { OptionTile, StepHeading, Swatch } from "./StudioControls";
import { FALLBACK_SATIN, toViewerDesign } from "./studio-design";
import { ExtrasStep, LiningStep, PatternStep, SizeStep } from "./StudioOptionSteps";
import { StudioStage } from "./StudioStage";
import { StickyAddBar, StudioSummary, type SummaryLine } from "./StudioSummary";

export interface StudioInitialState {
  productSlug?: string;
  variantId?: string;
  name?: string;
  font?: LetteringFontId;
  thread?: ThreadColourId;
  band?: BandColourId;
  motif?: MotifId;
  size?: string;
  lining?: string;
  pattern?: string;
  extras?: string[];
}

function firstAvailable(product: PersonalizableProduct) {
  return product.variants.find((variant) => variant.available > 0) ?? product.variants[0];
}

function optionsOf(product: PersonalizableProduct, kind: OptionKind): StudioOption[] {
  return product.studio?.options.filter((option) => option.kind === kind) ?? [];
}

/** Keeps a code from a shared link only if this product still offers it. */
function validCode(options: StudioOption[], code: string | undefined): string | undefined {
  return options.some((option) => option.code === code && option.available) ? code : undefined;
}

export function PersonalizeStudio({ products, productionTime, initial }: { products: PersonalizableProduct[]; productionTime: string; initial: StudioInitialState }) {
  const { addPersonalizedItem, pending } = useStorefront();

  const [productId, setProductId] = useState(() => (products.find((product) => product.slug === initial.productSlug) ?? products[0]).id);
  const product = products.find((entry) => entry.id === productId) ?? products[0];
  const [variantChoice, setVariantChoice] = useState<string | undefined>(initial.variantId);
  const variant = product.variants.find((entry) => entry.id === variantChoice) ?? firstAvailable(product);

  const sizes = optionsOf(product, "SIZE");
  const linings = optionsOf(product, "LINING");
  const patterns = optionsOf(product, "PATTERN");
  const extrasOffered = optionsOf(product, "EXTRA");

  const [name, setName] = useState(initial.name ?? "");
  const [touched, setTouched] = useState(Boolean(initial.name));
  const [font, setFont] = useState<LetteringFontId>(initial.font ?? DEFAULT_PERSONALIZATION.font);
  const [thread, setThread] = useState<ThreadColourId>(initial.thread ?? DEFAULT_PERSONALIZATION.thread);
  const [band, setBand] = useState<BandColourId>(initial.band ?? DEFAULT_PERSONALIZATION.band);
  const [motif, setMotif] = useState<MotifId>(initial.motif ?? DEFAULT_PERSONALIZATION.motif);
  const [size, setSize] = useState(() => validCode(sizes, initial.size));
  const [lining, setLining] = useState(() => validCode(linings, initial.lining));
  const [pattern, setPattern] = useState(() => validCode(patterns, initial.pattern));
  const [extras, setExtras] = useState<string[]>(() => (initial.extras ?? []).filter((code) => validCode(extrasOffered, code)));
  const [quantity, setQuantity] = useState(1);
  const [copied, setCopied] = useState(false);
  const [sizePrompt, setSizePrompt] = useState(false);

  const nameCheck = useMemo(() => nameSchema.safeParse(name), [name]);
  const nameError = touched && !nameCheck.success ? nameCheck.error.issues[0]?.message : undefined;
  const validName = nameCheck.success ? nameCheck.data : null;
  const soldOut = !variant || variant.available <= 0;
  const satinHex = variant?.colorHex ?? FALLBACK_SATIN;
  const sizeOption = sizes.find((option) => option.code === size) ?? null;
  const liningOption = linings.find((option) => option.code === lining) ?? null;
  const patternOption = patterns.find((option) => option.code === pattern) ?? null;
  const extraOptions = extrasOffered.filter((option) => extras.includes(option.code));
  const needsSize = sizes.length > 0 && !sizeOption;
  const banded = !product.studio || product.studio.construction.style === "BANDED";

  const optionsPesewas = [sizeOption, liningOption, patternOption, ...extraOptions].reduce((sum, option) => sum + (option?.pricePesewas ?? 0), 0);
  const unitPesewas = (variant?.pricePesewas ?? 0) + product.feePesewas + optionsPesewas;
  const selection = product.studio ? { size, lining, pattern, extras: extras.length ? extras : undefined } : undefined;

  const selectProduct = (id: string) => {
    setProductId(id);
    setVariantChoice(undefined);
    setSize(undefined);
    setLining(undefined);
    setPattern(undefined);
    setExtras([]);
  };

  // Keep the design in the address bar so it can be shared or revisited.
  const shareUrl = studioHref({
    productSlug: product.slug,
    variantId: variant?.id,
    personalization: { name: name.trim() || undefined, font, thread, band, motif, options: selection },
  });
  useEffect(() => {
    const timer = window.setTimeout(() => window.history.replaceState(null, "", shareUrl), 300);
    return () => window.clearTimeout(timer);
  }, [shareUrl]);

  async function handleAdd() {
    setTouched(true);
    if (needsSize) {
      setSizePrompt(true);
      document.getElementById("studio-size")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (!validName) {
      document.getElementById("studio-name")?.focus();
      return;
    }
    if (!variant || soldOut) return;
    await addPersonalizedItem(variant.id, quantity, { name: validName, font, thread, band, motif, ...(selection ? { options: selection } : {}) });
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

  // The React Compiler memoises this; the viewer only rebuilds geometry when construction or size change.
  const design3d = product.studio
    ? toViewerDesign(product.studio, { satinHex, name: validName, font, thread, band, motif, size: sizeOption, lining: liningOption, pattern: patternOption })
    : null;
  const design2d = { satinHex: variant?.colorHex ?? null, name: validName ?? name, font, thread, band, motif };

  const sizeFit = sizeOption ? describeSizeFit(sizeOption.size) : null;
  const summary: SummaryLine[] = [
    { label: product.name, value: variant?.name ?? "", pricePesewas: variant?.pricePesewas ?? 0 },
    ...(sizeOption ? [{ label: "Size", value: sizeFit ? `${sizeOption.label} (${sizeFit})` : sizeOption.label, pricePesewas: sizeOption.pricePesewas }] : []),
    ...(patternOption ? [{ label: "Pattern", value: patternOption.label, pricePesewas: patternOption.pricePesewas }] : []),
    ...(liningOption ? [{ label: "Lining", value: liningOption.label, pricePesewas: liningOption.pricePesewas }] : []),
    { label: "Embroidered name", value: validName ?? "—", pricePesewas: product.feePesewas },
    ...extraOptions.map((option) => ({ label: "Extra", value: option.label, pricePesewas: option.pricePesewas })),
  ];
  const addLabel = soldOut ? "Sold out in this colour" : pending ? "Adding…" : needsSize ? "Choose a size" : "Add to bag";
  const caption = [product.name, variant?.name, sizeOption?.label, patternOption?.label].filter(Boolean).join(" · ");

  // Steps are numbered in the order they appear; optional steps only count when shown.
  const steps: StepId[] = [
    ...(products.length > 1 ? (["bonnet"] as const) : []),
    ...(sizes.length > 0 ? (["size"] as const) : []),
    "satin",
    ...(patterns.length > 0 ? (["pattern"] as const) : []),
    ...(linings.length > 0 ? (["lining"] as const) : []),
    ...(banded ? (["band"] as const) : []),
    "name",
    "lettering",
    "thread",
    "motif",
    ...(extrasOffered.length > 0 ? (["extras"] as const) : []),
  ];
  const stepNumber = (id: StepId) => steps.indexOf(id) + 1;

  return (
    <div className={cn("grid gap-10 pb-24 lg:grid-cols-12 lg:gap-16 lg:pb-0", letteringFontVariables)}>
      <div className="lg:col-span-7">
        <div className="lg:sticky lg:top-28">
          <StudioStage
            design3d={design3d}
            design2d={design2d}
            modelVerified={product.studio?.modelVerified ?? false}
            uploadedModel={Boolean(design3d?.modelUrl)}
            caption={caption}
            onShare={() => void handleShare()}
            shareLabel={copied ? "Link copied" : "Share design"}
          />
          <p className="mt-3 hidden text-xs leading-relaxed text-muted lg:block">
            {product.studio
              ? "Turn the bonnet to see every side. Each piece is cut and sewn by hand, so gathers and lettering placement vary slightly on the finished bonnet."
              : "A digital illustration of your design. Every bonnet is made by hand, so lettering size and placement may vary very slightly on the finished piece."}
          </p>
        </div>
      </div>

      <div className="space-y-11 lg:col-span-5">
        {products.length > 1 ? (
          <fieldset>
            <legend className="sr-only">Choose your bonnet</legend>
            <StepHeading index={stepNumber("bonnet")} title="The bonnet" value={product.name} />
            <div className="grid grid-cols-2 gap-3">
              {products.map((entry) => (
                <OptionTile key={entry.id} name="product" value={entry.id} checked={entry.id === product.id} label={entry.name} onSelect={selectProduct} className="items-stretch p-2 text-left">
                  <span className="relative block aspect-square overflow-hidden bg-sand">
                    {entry.imageUrl ? <Image src={entry.imageUrl} alt="" fill sizes="160px" className="object-cover" /> : null}
                  </span>
                  <span className="mt-2 block px-1 font-serif text-base leading-tight">{entry.name}</span>
                  {entry.studio ? <span className="px-1 text-[0.62rem] uppercase tracking-[0.14em] text-gold-deep">3D studio</span> : null}
                </OptionTile>
              ))}
            </div>
          </fieldset>
        ) : null}

        {sizes.length > 0 ? (
          <div>
            <SizeStep
              index={stepNumber("size")}
              options={sizes}
              value={size}
              onChange={(code) => {
                setSize(code);
                setSizePrompt(false);
              }}
            />
            {sizePrompt && needsSize ? (
              <p role="alert" className="mt-2 text-xs text-danger">
                Please choose a size first.
              </p>
            ) : null}
          </div>
        ) : null}

        <fieldset>
          <legend className="sr-only">Satin colour</legend>
          <StepHeading index={stepNumber("satin")} title="Satin colour" value={variant ? `${variant.name}${variant.available <= 0 ? " — sold out" : ""}` : undefined} />
          <div className="flex flex-wrap gap-2.5">
            {product.variants.map((entry) => (
              <Swatch
                key={entry.id}
                name="satin"
                value={entry.id}
                checked={variant?.id === entry.id}
                label={`${entry.name}${entry.available <= 0 ? " (sold out)" : ""}`}
                fill={entry.colorHex ?? FALLBACK_SATIN}
                disabled={entry.available <= 0}
                onSelect={setVariantChoice}
              />
            ))}
          </div>
          {variant?.lowStock && variant.available > 0 ? <p className="mt-3 text-xs text-gold-deep">Only a few left in this colour.</p> : null}
        </fieldset>

        {patterns.length > 0 ? <PatternStep index={stepNumber("pattern")} options={patterns} value={pattern} satinHex={satinHex} onChange={setPattern} /> : null}
        {linings.length > 0 ? <LiningStep index={stepNumber("lining")} options={linings} value={lining} satinHex={satinHex} onChange={setLining} /> : null}
        {banded ? <BandStep index={stepNumber("band")} band={band} satinHex={satinHex} onChange={setBand} /> : null}

        <NameStep index={stepNumber("name")} name={name} error={nameError} onChange={setName} onBlur={() => setTouched(true)} />
        <LetteringStep index={stepNumber("lettering")} font={font} sampleName={validName ?? "Ama"} onChange={setFont} />
        <ThreadStep index={stepNumber("thread")} thread={thread} onChange={setThread} />
        <MotifStep index={stepNumber("motif")} motif={motif} onChange={setMotif} />
        {extrasOffered.length > 0 ? <ExtrasStep index={stepNumber("extras")} options={extrasOffered} value={extras} onChange={setExtras} /> : null}

        <StudioSummary
          lines={summary}
          unitPesewas={unitPesewas}
          quantity={quantity}
          maxQuantity={variant?.available ?? 1}
          onQuantity={setQuantity}
          onAdd={() => void handleAdd()}
          addLabel={addLabel}
          disabled={pending || soldOut}
          productionTime={productionTime}
        />
      </div>

      <StickyAddBar totalPesewas={unitPesewas * quantity} onAdd={() => void handleAdd()} addLabel={addLabel} disabled={pending || soldOut} />
    </div>
  );
}
