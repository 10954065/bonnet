import type { ReactNode } from "react";

import { PageIntro } from "@/components/editorial/PageIntro";

import { CategoryNav } from "./CategoryNav";

/** Shared frame for listing pages: editorial header, category navigation, then the listing. */
export function ShopShell({
  eyebrow,
  title,
  intro,
  activeHref,
  children,
}: {
  eyebrow?: string;
  title: string;
  intro?: string | null;
  activeHref: string;
  children: ReactNode;
}) {
  return (
    <div className="container-luxe pb-24 pt-14 lg:pb-36 lg:pt-20">
      <PageIntro eyebrow={eyebrow} title={title} intro={intro ?? undefined} />
      <div className="mt-12 lg:mt-16">
        <CategoryNav active={activeHref} />
      </div>
      <div className="mt-6">{children}</div>
    </div>
  );
}
