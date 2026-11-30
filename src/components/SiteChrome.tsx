import Link from "next/link";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { FooterContact } from "./FeedbackLink";

export function SiteHeader() {
  return (
    <header className="flex items-center justify-between">
      <Link href="/" className="font-meme text-xl uppercase tracking-wider">
        {siteConfig.name}
      </Link>
      <span className="rounded-full bg-chip px-3 py-1 text-xs text-muted">by {siteConfig.publisher}</span>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="space-y-3 text-center text-xs leading-relaxed text-muted">
      <FooterContact />
      <p>{en.footer.sources}</p>
      <p>{en.footer.fhfa}</p>
      <p>{en.footer.disclaimer}</p>
      <nav aria-label="Explore" className="flex flex-wrap justify-center gap-x-4">
        <Link href="/home-prices" className="inline-flex min-h-11 items-center underline underline-offset-4">
          {en.homePrices.nav}
        </Link>
        <Link href="/methodology" className="inline-flex min-h-11 items-center underline underline-offset-4">
          {en.homePrices.place.methodology}
        </Link>
      </nav>
      <nav aria-label="Legal" className="flex justify-center gap-4">
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-4">
          {en.footer.privacy}
        </Link>
        <Link href="/terms" className="inline-flex min-h-11 items-center underline underline-offset-4">
          {en.footer.terms}
        </Link>
      </nav>
    </footer>
  );
}
