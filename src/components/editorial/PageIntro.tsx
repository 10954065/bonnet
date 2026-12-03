import { LineReveal, Reveal } from "@/components/motion/Reveal";

/** Editorial page header used on content, policy and listing pages. */
export function PageIntro({
  eyebrow,
  title,
  intro,
  align = "left",
}: {
  eyebrow?: string;
  title: string;
  intro?: string;
  align?: "left" | "center";
}) {
  const centered = align === "center";
  return (
    <header className={centered ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}>
      {eyebrow ? (
        <Reveal>
          <p className={`eyebrow mb-5 flex items-center gap-3 text-muted ${centered ? "justify-center" : ""}`}>
            <span aria-hidden="true" className="h-px w-8 bg-gold" />
            {eyebrow}
          </p>
        </Reveal>
      ) : null}
      <h1 className="font-serif text-headline font-light">
        <LineReveal lines={[title]} immediate delay={0.1} />
      </h1>
      {intro ? (
        <Reveal delay={0.2}>
          <p className="mt-6 text-[1.02rem] leading-relaxed text-espresso/80">{intro}</p>
        </Reveal>
      ) : null}
    </header>
  );
}
