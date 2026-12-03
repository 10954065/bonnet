import Image from "next/image";

import { cn } from "@/lib/utils";

interface WordmarkProps {
  name: string;
  logoUrl?: string | null;
  className?: string;
}

/** The brand wordmark — a typographic mark, or the client's logo when one is configured. */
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
  return (
    <span className={cn("font-serif text-[1.6rem] font-normal leading-none tracking-[0.34em] lg:text-[1.95rem]", className)}>
      {/* Trailing letter-spacing is visually compensated so the mark stays optically centred. */}
      <span className="-mr-[0.34em]">{name}</span>
    </span>
  );
}
