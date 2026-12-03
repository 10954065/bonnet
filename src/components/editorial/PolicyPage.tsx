import type { ReactNode } from "react";

import { PageIntro } from "./PageIntro";

export interface PolicySection {
  heading: string;
  body: ReactNode;
}

/**
 * Shared layout for policy pages. The copy shipped with the site is a starting
 * template — the client must review it with their own legal advice before launch.
 */
export function PolicyPage({
  title,
  intro,
  updated,
  sections,
}: {
  title: string;
  intro: string;
  updated: string;
  sections: PolicySection[];
}) {
  return (
    <div className="container-luxe pb-24 pt-16 lg:pb-36 lg:pt-24">
      <PageIntro eyebrow="Customer care" title={title} intro={intro} />
      <p className="mt-6 text-xs uppercase tracking-[0.18em] text-muted">Last updated {updated}</p>
      <div className="mt-14 grid gap-12 lg:mt-20 lg:grid-cols-12">
        <nav aria-label="On this page" className="hidden lg:col-span-3 lg:block">
          <ul className="sticky top-28 space-y-3 border-l border-line pl-5 text-sm text-muted">
            {sections.map((section, index) => (
              <li key={section.heading}>
                <a href={`#section-${index + 1}`} className="transition-colors hover:text-espresso">
                  {section.heading}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="space-y-12 lg:col-span-8 lg:col-start-5">
          {sections.map((section, index) => (
            <section key={section.heading} id={`section-${index + 1}`} className="scroll-mt-28 border-t border-line pt-8">
              <h2 className="font-serif text-[1.85rem] leading-tight">{section.heading}</h2>
              <div className="mt-4 space-y-4 text-[0.97rem] leading-[1.8] text-espresso/85 [&_a]:link-underline-static [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-2">
                {section.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
