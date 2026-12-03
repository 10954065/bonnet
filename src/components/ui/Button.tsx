import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

import { cn } from "@/lib/utils";

type Variant = "primary" | "light" | "outline" | "outline-light" | "link" | "link-light";
type Size = "sm" | "md" | "lg";

const base =
  "group/btn relative isolate inline-flex items-center justify-center gap-3 overflow-hidden whitespace-nowrap text-[0.6875rem] font-semibold uppercase tracking-[0.22em] transition-[color,background-color,border-color,opacity,transform] duration-500 ease-luxe active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50";

/** A fill that rises from the bottom on hover — a quieter alternative to colour swaps. */
const fill =
  "before:absolute before:inset-0 before:-z-10 before:origin-bottom before:scale-y-0 before:transition-transform before:duration-500 before:ease-luxe hover:before:scale-y-100";

const variants: Record<Variant, string> = {
  primary: cn("bg-espresso text-cream before:bg-night", fill),
  light: cn("bg-ivory text-espresso before:bg-cream", fill),
  outline: cn("border border-espresso text-espresso before:bg-espresso hover:text-cream", fill),
  "outline-light": cn("border border-cream/70 text-cream before:bg-cream hover:text-espresso", fill),
  link: "h-auto px-0 text-espresso link-underline-static",
  "link-light": "h-auto px-0 text-cream link-underline-static",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-5",
  md: "h-12 px-8",
  lg: "h-14 px-10",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  className,
}: {
  variant?: Variant;
  size?: Size;
  className?: string;
} = {}): string {
  const isLink = variant === "link" || variant === "link-light";
  return cn(base, !isLink && sizes[size], variants[variant], className);
}

type ButtonLinkProps = Omit<ComponentProps<typeof Link>, "className"> & {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
};

export function ButtonLink({ variant, size, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={buttonClasses({ variant, size, className })} {...props}>
      {children}
    </Link>
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
};

export function Button({ variant, size, className, type = "button", children, ...props }: ButtonProps) {
  return (
    <button type={type} className={buttonClasses({ variant, size, className })} {...props}>
      {children}
    </button>
  );
}
