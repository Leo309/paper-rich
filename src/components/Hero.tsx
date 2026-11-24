import { en } from "@/copy/en";

// The headline block. Plain markup (no entrance animation) because it is also part of the
// statically prerendered page, and it must look identical before and after hydration.
export default function Hero() {
  const [before, marked, after] = en.hero.titleParts;
  return (
    <section className="space-y-3">
      <p className="font-meme text-sm uppercase tracking-widest text-you-side">{en.hero.kicker}</p>
      <h1 className="text-[clamp(2.4rem,9vw,3.75rem)] font-extrabold leading-[1.02] tracking-tight">
        {before}
        <span className="marker">{marked}</span>
        {after}
      </h1>
      <p className="text-base leading-relaxed text-muted">{en.hero.body}</p>
    </section>
  );
}
