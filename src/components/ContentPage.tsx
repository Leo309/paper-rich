import type { ReactNode } from "react";
import { SiteFooter, SiteHeader } from "./SiteChrome";

// Shell for the read-only content pages (home prices, methodology): a wider column than the calculator.
export default function ContentPage({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-6 px-4 pb-16 pt-5 sm:pt-10">
      <SiteHeader />
      <main className="flex flex-col gap-6">{children}</main>
      <SiteFooter />
    </div>
  );
}

export const cardClass = "rounded-3xl bg-card/90 p-5 shadow-[0_8px_0_var(--color-line)] sm:p-7";
