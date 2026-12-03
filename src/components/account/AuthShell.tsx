import Image from "next/image";
import type { ReactNode } from "react";

import { Reveal } from "@/components/motion/Reveal";
import { media } from "@/config/media";

/** Split editorial layout shared by sign-in, registration and password pages. */
export function AuthShell({
  eyebrow,
  title,
  intro,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  intro?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-[calc(100svh-5rem)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-night lg:block">
        <Image
          src={media.brandStory.src}
          alt={media.brandStory.alt}
          fill
          sizes="50vw"
          quality={75}
          className="object-cover opacity-80"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-night/70 via-transparent to-transparent" />
        <p className="absolute bottom-12 left-12 max-w-sm font-serif text-3xl font-light italic leading-snug text-cream">
          Handmade softness, made to be yours.
        </p>
      </div>
      <div className="flex items-center justify-center px-4 py-16 sm:px-10 lg:py-24">
        <div className="w-full max-w-md">
          <Reveal>
            <p className="eyebrow mb-5 flex items-center gap-3 text-muted">
              <span aria-hidden="true" className="h-px w-8 bg-gold" />
              {eyebrow}
            </p>
            <h1 className="font-serif text-5xl font-light leading-[1.05]">{title}</h1>
            {intro ? <p className="mt-5 leading-relaxed text-espresso/80">{intro}</p> : null}
          </Reveal>
          <div className="mt-10">{children}</div>
          {footer ? <div className="mt-10 border-t border-line pt-6 text-sm text-muted">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}

export function AuthFormSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="skeleton h-12" />
      <div className="skeleton h-12" />
      <div className="skeleton h-14" />
    </div>
  );
}

export function AccountSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="skeleton h-12 w-2/3" />
      <div className="skeleton h-40" />
      <div className="skeleton h-40" />
    </div>
  );
}
