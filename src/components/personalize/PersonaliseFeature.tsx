"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { EASE_LUXE, Reveal } from "@/components/motion/Reveal";
import { BonnetShowcase } from "@/components/studio3d/BonnetShowcase";
import { ButtonLink } from "@/components/ui/Button";
import type { SectionContent } from "@/lib/content/schemas";
import { DEFAULT_CONSTRUCTION } from "@/lib/customization/construction";
import { parseCamera, parseTextures, parseZones, type StudioCustomization } from "@/lib/customization/settings";
import type { BandColourId, LetteringFontId, MotifId, ThreadColourId } from "@/lib/personalization/options";

import { BonnetPreview } from "./BonnetPreview";
import { toViewerDesign } from "./studio-design";

/** Example looks the showcase cycles through (paired with the configured example names). */
const LOOKS: { satinHex: string; font: LetteringFontId; thread: ThreadColourId; band: BandColourId; motif: MotifId }[] = [
  { satinHex: "#2B3F9E", font: "brush", thread: "pearl", band: "midnight", motif: "butterfly" },
  { satinHex: "#D9C3A0", font: "signature", thread: "gold", band: "chocolate", motif: "none" },
  { satinHex: "#5E1F2B", font: "classic", thread: "gold", band: "noir", motif: "crown" },
  { satinHex: "#E6C3BC", font: "signature", thread: "rose-gold", band: "ivory", motif: "heart" },
  { satinHex: "#1E5B4B", font: "modern", thread: "pearl", band: "noir", motif: "star" },
  { satinHex: "#1B1716", font: "brush", thread: "silver", band: "match", motif: "flower" },
];

const CYCLE_MS = 4200;

/** Used when no bonnet has a published 3D set-up yet: the standard reference bonnet. */
const REFERENCE_STUDIO: StudioCustomization = {
  construction: DEFAULT_CONSTRUCTION,
  modelUrl: null,
  modelBaseCircumferenceCm: null,
  modelVerified: false,
  zones: parseZones({}),
  textures: parseTextures({}),
  camera: parseCamera({}),
  options: [],
};

export function PersonaliseFeature({ content, studio }: { content: SectionContent<"personalise_feature">; studio: StudioCustomization | null }) {
  const reduceMotion = useReducedMotion();
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const timer = window.setInterval(() => setIndex((value) => value + 1), CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const look = LOOKS[index % LOOKS.length];
  const name = content.exampleNames[index % content.exampleNames.length];
  const design = toViewerDesign(studio ?? REFERENCE_STUDIO, {
    ...look,
    name,
    size: null,
    lining: null,
    pattern: null,
  });
  const illustration = (
    <AnimatePresence initial={false}>
      <motion.div
        key={index}
        className="absolute inset-0"
        initial={{ opacity: 0, scale: 0.985 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 1.1, ease: EASE_LUXE }}
      >
        <BonnetPreview design={{ ...look, name }} label={`Example personalised bonnet reading ${name}`} />
      </motion.div>
    </AnimatePresence>
  );

  return (
    <section aria-labelledby="personalise-heading" className="relative overflow-hidden bg-night text-cream">
      <div aria-hidden="true" className="grain pointer-events-none absolute inset-0 opacity-30" />
      <div className="container-luxe section-pad relative grid items-center gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Reveal>
            {content.eyebrow ? (
              <p className="eyebrow mb-6 flex items-center gap-3 text-gold">
                <span aria-hidden="true" className="h-px w-8 bg-gold" />
                {content.eyebrow}
              </p>
            ) : null}
            <h2 id="personalise-heading" className="font-serif text-headline font-light">
              {content.heading}
            </h2>
            {content.body ? <p className="mt-6 max-w-md text-[1.02rem] leading-relaxed text-cream/75">{content.body}</p> : null}
            <ButtonLink href={content.cta.href} variant="light" size="lg" className="mt-10">
              {content.cta.label}
            </ButtonLink>
          </Reveal>
        </div>

        <div className="lg:col-span-7">
          <div className="relative mx-auto max-w-[640px]">
            <div
              aria-hidden="true"
              className="absolute inset-x-[8%] bottom-[6%] top-[10%] rounded-full bg-[radial-gradient(closest-side,rgba(237,227,213,0.22),transparent)] blur-2xl"
            />
            <BonnetShowcase
              design={design}
              fallback={illustration}
              label={`3D preview of a personalised satin bonnet embroidered with the name ${name}`}
              className="aspect-[640/540]"
            />
            <p className="mt-2 text-center text-xs tracking-[0.14em] text-cream/50 uppercase">
              Your bonnet, before we make it · handmade in Ghana
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
