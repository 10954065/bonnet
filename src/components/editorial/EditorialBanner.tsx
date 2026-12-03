"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

import { LineReveal, Reveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import type { SectionContent } from "@/lib/content/schemas";

/** Full-bleed image-led storytelling banner with restrained parallax. */
export function EditorialBanner({ content }: { content: SectionContent<"editorial_banner"> }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], reduce ? ["0%", "0%"] : ["-9%", "9%"]);

  return (
    <section
      ref={ref}
      aria-labelledby="editorial-banner-heading"
      className="grain relative flex min-h-[78svh] items-end overflow-hidden bg-night text-cream lg:min-h-[92svh] lg:items-center"
    >
      <motion.div style={{ y }} className="absolute -inset-y-[12%] inset-x-0">
        <Image
          src={content.image.src}
          alt={content.image.alt}
          fill
          sizes="100vw"
          quality={75}
          style={{ objectPosition: content.focalPoint }}
          className="object-cover"
        />
      </motion.div>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-night/85 via-night/35 to-night/10 lg:bg-gradient-to-r lg:from-night/75 lg:via-night/30 lg:to-transparent" />

      <div className="container-luxe relative z-[2] py-20 lg:py-28">
        <div className="max-w-2xl">
          {content.eyebrow ? (
            <Reveal>
              <p className="eyebrow mb-6 flex items-center gap-4 text-cream/85">
                <span aria-hidden="true" className="h-px w-10 bg-gold" />
                {content.eyebrow}
              </p>
            </Reveal>
          ) : null}
          <h2 id="editorial-banner-heading" className="font-serif text-[clamp(2.8rem,1.4rem+5vw,6.5rem)] font-light leading-[0.95]">
            <LineReveal lines={[content.headline]} />
          </h2>
          {content.body ? (
            <Reveal delay={0.2}>
              <p className="mt-8 max-w-md text-[0.95rem] leading-relaxed text-cream/85">{content.body}</p>
            </Reveal>
          ) : null}
          <Reveal delay={0.3}>
            <ButtonLink href={content.cta.href} variant="outline-light" size="lg" className="mt-10">
              {content.cta.label}
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
