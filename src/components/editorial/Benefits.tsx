import { Reveal } from "@/components/motion/Reveal";
import type { SectionContent } from "@/lib/content/schemas";

import { SectionHeading } from "./SectionHeading";

/** The store's promises, presented as a numbered editorial index rather than icon cards. */
export function Benefits({ content }: { content: SectionContent<"benefits"> }) {
  return (
    <section aria-labelledby="benefits-heading" className="section-pad bg-ivory">
      <div className="container-luxe">
        {content.heading ? (
          <SectionHeading id="benefits-heading" eyebrow={content.eyebrow} heading={content.heading} />
        ) : null}
        <ol className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:mt-20 lg:grid-cols-4">
          {content.items.map((item, index) => (
            <li key={item.title}>
              <Reveal delay={index * 0.08} className="border-t border-espresso/20 pt-7">
                <span className="font-serif text-lg italic text-gold-deep">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="mt-5 font-serif text-[1.6rem] leading-tight">{item.title}</h3>
                <p className="mt-4 text-sm leading-relaxed text-muted">{item.body}</p>
              </Reveal>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
