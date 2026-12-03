"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useActionState, useId } from "react";

import { EASE_LUXE } from "@/components/motion/Reveal";
import { subscribeToNewsletter, type NewsletterState } from "@/lib/newsletter/actions";
import { cn } from "@/lib/utils";

interface NewsletterFormProps {
  ctaLabel: string;
  consentText: string;
  source: "homepage" | "footer";
  tone?: "light" | "dark";
}

const initialState: NewsletterState = { status: "idle" };

export function NewsletterForm({ ctaLabel, consentText, source, tone = "light" }: NewsletterFormProps) {
  const [state, formAction, isPending] = useActionState(subscribeToNewsletter, initialState);
  const id = useId();
  const dark = tone === "dark";
  const fieldErrors = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <div className="relative">
      <AnimatePresence mode="wait" initial={false}>
        {state.status === "success" ? (
          <motion.div
            key="success"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE_LUXE }}
            className="flex items-start gap-4"
          >
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.6, ease: EASE_LUXE, delay: 0.15 }}
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-full border",
                dark ? "border-gold text-gold" : "border-espresso text-espresso",
              )}
            >
              <Check size={18} strokeWidth={1.5} aria-hidden="true" />
            </motion.span>
            <p className={cn("pt-2 font-serif text-xl leading-snug", dark ? "text-cream" : "text-espresso")}>
              {state.message}
            </p>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            action={formAction}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.4 }}
            noValidate
            className="w-full"
          >
            <input type="hidden" name="source" value={source} />
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor={`${id}-company`}>Company</label>
              <input id={`${id}-company`} name="company" type="text" tabIndex={-1} autoComplete="off" />
            </div>

            <div
              className={cn(
                "flex flex-col gap-3 border-b pb-1 sm:flex-row sm:items-end",
                dark ? "border-cream/40 focus-within:border-cream" : "border-espresso/40 focus-within:border-espresso",
                "transition-colors duration-500",
              )}
            >
              <label htmlFor={`${id}-email`} className="sr-only">
                Email address
              </label>
              <input
                id={`${id}-email`}
                name="email"
                type="email"
                required
                autoComplete="email"
                inputMode="email"
                placeholder="Your email address"
                aria-invalid={Boolean(fieldErrors?.email)}
                aria-describedby={fieldErrors?.email ? `${id}-email-error` : undefined}
                className={cn(
                  "h-12 w-full min-w-0 flex-1 bg-transparent text-base outline-none",
                  dark ? "text-cream placeholder:text-cream/60" : "text-espresso placeholder:text-muted",
                )}
              />
              <button
                type="submit"
                disabled={isPending}
                className={cn(
                  "eyebrow h-12 shrink-0 text-left transition-opacity duration-300 disabled:opacity-50 sm:px-2 sm:text-right",
                  dark ? "text-cream hover:text-gold" : "text-espresso hover:text-gold-deep",
                )}
              >
                {isPending ? "Joining…" : ctaLabel}
              </button>
            </div>
            {fieldErrors?.email ? (
              <p id={`${id}-email-error`} className={cn("mt-2 text-sm", dark ? "text-[#f0b8a8]" : "text-danger")}>
                {fieldErrors.email}
              </p>
            ) : null}

            <label className={cn("mt-5 flex cursor-pointer items-start gap-3 text-xs leading-relaxed", dark ? "text-cream/75" : "text-muted")}>
              <input
                type="checkbox"
                name="consent"
                required
                aria-invalid={Boolean(fieldErrors?.consent)}
                className={cn("mt-0.5 size-4 shrink-0", dark ? "accent-gold" : "accent-espresso")}
              />
              <span>{consentText}</span>
            </label>
            {fieldErrors?.consent ? (
              <p className={cn("mt-2 text-sm", dark ? "text-[#f0b8a8]" : "text-danger")}>{fieldErrors.consent}</p>
            ) : null}
            {state.status === "error" && !fieldErrors?.email && !fieldErrors?.consent ? (
              <p role="alert" className={cn("mt-3 text-sm", dark ? "text-[#f0b8a8]" : "text-danger")}>
                {state.message}
              </p>
            ) : null}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}
