import { Suspense } from "react";
import Calculator from "@/components/Calculator";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { isDevData } from "@/lib/data";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-6 px-4 pb-16 pt-5 sm:pt-10">
      <header className="flex items-center justify-between">
        <span className="font-meme text-xl uppercase tracking-wider">{siteConfig.name}</span>
        <span className="rounded-full bg-chip px-3 py-1 text-xs text-muted">by {siteConfig.publisher}</span>
      </header>

      {/* The calculator reads its inputs from the URL, which needs a Suspense boundary to prerender. */}
      <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-card/60" />}>
        <Calculator />
      </Suspense>

      <footer className="space-y-2 text-center text-xs text-muted">
        {isDevData && <p className="rounded-xl bg-meme px-3 py-2 font-medium text-ink">{en.footer.devData}</p>}
        <p>{en.footer.disclaimer}</p>
      </footer>
    </div>
  );
}
