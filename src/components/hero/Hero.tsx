"use client";

import Image from "next/image";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type CSSProperties } from "react";

import { EASE_LUXE, LineReveal } from "@/components/motion/Reveal";
import { ButtonLink } from "@/components/ui/Button";
import type { SectionContent } from "@/lib/content/schemas";

/**
 * Full-bleed cinematic campaign hero.
 * The image unveils from a framed crop, the headline rises line by line, then
 * the supporting copy and calls to action settle in. Gentle parallax on scroll.
 */
export function Hero({ content }: { content: SectionContent<"hero"> }) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] });
  const imageY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "14%"]);
  const contentY = useTransform(scrollYProgress, [0, 1], ["0%", reduce ? "0%" : "-18%"]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.7], [1, reduce ? 1 : 0]);

  const focalStyle = {
    "--focal": content.focalPoint,
    "--focal-mobile": content.mobileFocalPoint,
  } as CSSProperties;

  return (
    <section
      ref={ref}
      aria-labelledby="hero-heading"
      className="grain relative -mt-16 h-[88svh] min-h-[560px] overflow-hidden bg-night text-cream lg:-mt-[76px] lg:h-[100svh] lg:min-h-[700px]"
    >
      {/* On desktop the photograph sits to the right so the headline reads on a dark field. */}
      <motion.div style={{ y: imageY }} className="absolute inset-0 lg:left-[30%]">
        <motion.div
          initial={reduce ? { opacity: 0 } : { clipPath: "inset(10% 9% 10% 9%)", scale: 1.14 }}
          animate={reduce ? { opacity: 1 } : { clipPath: "inset(0% 0% 0% 0%)", scale: 1 }}
          transition={{ duration: reduce ? 0.4 : 1.9, ease: EASE_LUXE }}
          className="absolute inset-0"
        >
          <Image
            src={content.image.src}
            alt={content.image.alt}
            fill
            preload
            fetchPriority="high"
            quality={85}
            sizes="100vw"
            style={focalStyle}
            className="object-cover object-[var(--focal-mobile)] lg:object-[var(--focal)]"
          />
        </motion.div>
      </motion.div>

      {/* Tonal grade: keeps type legible while letting the photograph breathe. */}
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-night/90 via-night/25 to-night/35" />
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-[30%] hidden w-[38%] bg-gradient-to-r from-night via-night/55 to-transparent lg:block"
      />
      <div aria-hidden="true" className="absolute inset-0 hidden bg-gradient-to-r from-night/40 via-transparent to-transparent lg:block" />

      <motion.div
        style={{ y: contentY, opacity: contentOpacity }}
        className="container-luxe relative z-[2] flex h-full flex-col justify-end pb-16 lg:pb-24"
      >
        <div className="max-w-4xl">
          {content.eyebrow ? (
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1, ease: EASE_LUXE, delay: 0.5 }}
              className="eyebrow mb-6 flex items-center gap-4 text-cream/85"
            >
              <span aria-hidden="true" className="h-px w-10 bg-gold" />
              {content.eyebrow}
            </motion.p>
          ) : null}

          <h1 id="hero-heading" className="font-serif text-display font-light">
            <LineReveal lines={content.headlineLines} immediate delay={0.65} stagger={0.14} />
          </h1>

          {content.subheading ? (
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.1, ease: EASE_LUXE, delay: 1.25 }}
              className="mt-7 max-w-md text-[0.95rem] leading-relaxed text-cream/85 lg:mt-9 lg:text-base"
            >
              {content.subheading}
            </motion.p>
          ) : null}

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1.1, ease: EASE_LUXE, delay: 1.45 }}
            className="mt-9 flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-10 lg:mt-11"
          >
            <ButtonLink href={content.primaryCta.href} variant="light" size="lg">
              {content.primaryCta.label}
            </ButtonLink>
            {content.secondaryCta ? (
              <ButtonLink href={content.secondaryCta.href} variant="link-light">
                {content.secondaryCta.label}
              </ButtonLink>
            ) : null}
          </motion.div>
        </div>
      </motion.div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 2 }}
        className="absolute bottom-8 left-1/2 z-[2] hidden -translate-x-1/2 flex-col items-center gap-4 lg:flex"
      >
        <span className="eyebrow text-[0.6rem] text-cream/70 [writing-mode:vertical-rl]">Scroll</span>
        <span className="relative h-16 w-px overflow-hidden bg-cream/25">
          <motion.span
            className="absolute inset-x-0 top-0 h-1/2 bg-cream"
            animate={reduce ? undefined : { y: ["-100%", "200%"] }}
            transition={{ duration: 2.2, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.4 }}
          />
        </span>
      </motion.div>
    </section>
  );
}
