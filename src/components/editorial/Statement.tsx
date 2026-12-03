import { Reveal, WordsReveal } from "@/components/motion/Reveal";
import type { SectionContent } from "@/lib/content/schemas";

/** A quiet editorial pause after the hero. */
export function Statement({ content }: { content: SectionContent<"statement"> }) {
  return (
    <section aria-label="Brand statement" className="section-pad bg-ivory">
      <div className="container-luxe flex flex-col items-center text-center">
        {content.eyebrow ? (
          <Reveal>
            <p className="eyebrow text-muted">{content.eyebrow}</p>
          </Reveal>
        ) : null}
        <Reveal delay={0.1}>
          <span aria-hidden="true" className="mx-auto my-8 block h-14 w-px bg-gold lg:my-10 lg:h-20" />
        </Reveal>
        <blockquote className="max-w-5xl">
          <p className="font-serif text-[clamp(2.1rem,1.2rem+3.6vw,4.75rem)] font-light italic leading-[1.08] text-espresso">
            <WordsReveal text={content.quote} />
          </p>
        </blockquote>
        {content.body ? (
          <Reveal delay={0.2}>
            <p className="mx-auto mt-10 max-w-lg text-[0.95rem] leading-relaxed text-muted">{content.body}</p>
          </Reveal>
        ) : null}
      </div>
    </section>
  );
}
