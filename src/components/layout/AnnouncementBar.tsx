"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";

const ROTATE_MS = 5000;

/** Slim top bar that gently rotates through announcement messages. */
export function AnnouncementBar({ messages }: { messages: string[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (messages.length < 2 || paused) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % messages.length), ROTATE_MS);
    return () => clearInterval(timer);
  }, [messages.length, paused]);

  if (messages.length === 0) return null;
  const message = messages[index % messages.length];

  return (
    <div
      role="region"
      aria-label="Announcements"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="relative z-[51] flex h-9 items-center justify-center overflow-hidden bg-night px-4 text-cream"
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={message}
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }}
          transition={{ duration: 0.6, ease: EASE_LUXE }}
          className="eyebrow truncate text-center text-[0.6rem] tracking-[0.12em] sm:text-[0.625rem] sm:tracking-[0.26em]"
        >
          {message}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
