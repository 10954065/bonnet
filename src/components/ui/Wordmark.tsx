import Image from "next/image";

import { cn } from "@/lib/utils";

interface WordmarkProps {
  name: string;
  logoUrl?: string | null;
  className?: string;
}

/**
 * The brand wordmark — a typographic lockup, or the client's logo when one is configured.
 * Multi-word names become a two-tier lockup ("Mandy" over "HAND MADE"); a single word keeps
 * a wide-tracked capital treatment. Sizes are in em so `className` text sizes scale the whole mark.
 */
export function Wordmark({ name, logoUrl, className }: WordmarkProps) {
  if (logoUrl) {
    return (
      <Image
        src={logoUrl}
        alt={name}
        width={160}
        height={48}
        className={cn("h-8 w-auto object-contain lg:h-9", className)}
      />
    );
  }

  const [primary, ...rest] = name.trim().split(/\s+/);
  const secondary = rest.join(" ");

  if (!secondary) {
    return (
      <span className={cn("font-serif text-[1.6rem] font-normal leading-none tracking-[0.34em] lg:text-[1.95rem]", className)}>
        {/* Trailing letter-spacing is visually compensated so the mark stays optically centred. */}
        <span className="-mr-[0.34em]">{name}</span>
      </span>
    );
  }

  return (
    <span className={cn("inline-flex flex-col items-center font-serif text-[1.75rem] leading-none lg:text-[2.05rem]", className)}>
      <span className="font-light italic tracking-[0.01em]">{primary}</span>
      <span className="mt-[0.2em] flex items-center gap-[0.5em] font-sans text-[0.26em] font-medium uppercase tracking-[0.55em]">
        <span aria-hidden="true" className="h-px w-[1.6em] bg-current opacity-50" />
        <span className="-mr-[0.55em]">{secondary}</span>
        <span aria-hidden="true" className="h-px w-[1.6em] bg-current opacity-50" />
      </span>
    </span>
  );
}
