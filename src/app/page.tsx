import { brand } from "@/config/brand";

/** Temporary foundation page — replaced by the cinematic storefront in Phase B. */
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-ivory px-6 text-center">
      <p className="eyebrow text-muted">{brand.descriptor}</p>
      <h1 className="font-serif text-display tracking-[0.12em]">{brand.name}</h1>
      <p className="max-w-md font-serif text-2xl italic text-espresso/80">{brand.tagline}</p>
    </main>
  );
}
