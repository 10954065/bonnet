"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";
import type { ReactNode } from "react";

export const EASE_LUXE = [0.22, 1, 0.36, 1] as const;

interface RevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  /** Vertical travel in px. */
  y?: number;
  duration?: number;
  /** Fraction of the element that must be visible before it reveals. */
  amount?: number;
}

/** Fades and lifts content into view once, when it scrolls into the viewport. */
export function Reveal({ children, className, delay = 0, y = 28, duration = 1.1, amount = 0.2 }: RevealProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      data-reveal
      className={className}
      initial={{ opacity: 0, y: reduce ? 0 : y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount }}
      transition={{ duration: reduce ? 0.3 : duration, ease: EASE_LUXE, delay }}
    >
      {children}
    </motion.div>
  );
}

const lineContainer: Variants = {
  hidden: {},
  visible: (stagger: number) => ({ transition: { staggerChildren: stagger } }),
};

const lineItem: Variants = {
  hidden: { y: "110%" },
  visible: { y: "0%", transition: { duration: 1.1, ease: EASE_LUXE } },
};

interface LineRevealProps {
  lines: string[];
  className?: string;
  lineClassName?: string;
  stagger?: number;
  delay?: number;
  /** Animate on mount rather than when scrolled into view. */
  immediate?: boolean;
}

/** Editorial headline reveal: each line rises out of a mask. */
export function LineReveal({
  lines,
  className,
  lineClassName,
  stagger = 0.12,
  delay = 0,
  immediate = false,
}: LineRevealProps) {
  const reduce = useReducedMotion();
  const trigger = immediate
    ? { animate: "visible" as const }
    : { whileInView: "visible" as const, viewport: { once: true, amount: 0.4 } };

  return (
    <motion.span
      data-reveal
      className={className}
      initial={reduce ? "visible" : "hidden"}
      custom={stagger}
      variants={lineContainer}
      transition={{ delayChildren: delay }}
      {...trigger}
    >
      {lines.map((line, index) => (
        <span key={`${index}-${line}`} className="block overflow-hidden pb-[0.08em]">
          <motion.span className={lineClassName ?? "block"} variants={lineItem}>
            {line}
          </motion.span>
        </span>
      ))}
    </motion.span>
  );
}

interface WordsRevealProps {
  text: string;
  className?: string;
}

/** Word-by-word fade for editorial statements. */
export function WordsReveal({ text, className }: WordsRevealProps) {
  const reduce = useReducedMotion();
  const words = text.split(/\s+/);
  return (
    <motion.span
      data-reveal
      className={className}
      initial={reduce ? "visible" : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.5 }}
      variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.06 } } }}
    >
      {words.map((word, index) => (
        <motion.span
          key={`${index}-${word}`}
          className="inline-block"
          variants={{
            hidden: { opacity: 0.12, y: 6, filter: "blur(4px)" },
            visible: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.9, ease: EASE_LUXE } },
          }}
        >
          {word}
          {index < words.length - 1 ? " " : ""}
        </motion.span>
      ))}
    </motion.span>
  );
}

/** Image wrapper that unveils with a clip-path wipe when scrolled into view. */
export function ImageReveal({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      data-reveal
      className={className}
      initial={reduce ? { opacity: 0 } : { clipPath: "inset(18% 0% 18% 0%)", opacity: 0.4 }}
      whileInView={reduce ? { opacity: 1 } : { clipPath: "inset(0% 0% 0% 0%)", opacity: 1 }}
      viewport={{ once: true, amount: 0.25 }}
      transition={{ duration: 1.4, ease: EASE_LUXE }}
    >
      {children}
    </motion.div>
  );
}
