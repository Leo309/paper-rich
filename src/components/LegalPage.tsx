import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./SiteChrome";

// Shared shell for the privacy and terms pages: a readable column on a calm card.
export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col gap-6 px-4 pb-16 pt-5 sm:pt-10">
      <SiteHeader />
      <article className="rounded-3xl bg-card/90 p-6 shadow-[0_8px_0_var(--color-line)] sm:p-8 [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <h1 className="text-4xl font-extrabold tracking-tight">{title}</h1>
        <p className="text-sm text-muted">Last updated {updated}</p>
        <div className="text-base leading-relaxed">{children}</div>
      </article>
      <SiteFooter />
    </div>
  );
}
