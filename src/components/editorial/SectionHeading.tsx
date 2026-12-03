import type { ReactNode } from "react";

import { Reveal } from "@/components/motion/Reveal";
import { cn } from "@/lib/utils";

interface SectionHeadingProps {
  eyebrow?: string;
  heading: string;
  subheading?: string;
  action?: ReactNode;
  align?: "left" | "center";
  id?: string;
  className?: string;
}

/** Consistent editorial section header: eyebrow, serif headline, optional aside. */
export function SectionHeading({ eyebrow, heading, subheading, action, align = "left", id, className }: SectionHeadingProps) {
  const centered = align === "center";
  return (
    <div
      className={cn(
        "flex flex-col gap-6",
        centered ? "items-center text-center" : "lg:flex-row lg:items-end lg:justify-between",
        className,
      )}
    >
      <Reveal className={cn("max-w-2xl", centered && "mx-auto")}>
        {eyebrow ? (
          <p className={cn("eyebrow mb-5 flex items-center gap-3 text-muted", centered && "justify-center")}>
            <span aria-hidden="true" className="h-px w-8 bg-gold" />
            {eyebrow}
          </p>
        ) : null}
        <h2 id={id} className="font-serif text-headline font-light">
          {heading}
        </h2>
        {subheading ? <p className="mt-4 font-serif text-xl italic text-muted lg:text-2xl">{subheading}</p> : null}
      </Reveal>
      {action ? <Reveal delay={0.15}>{action}</Reveal> : null}
    </div>
  );
}
