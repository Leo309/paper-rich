import Link from "next/link";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { isDevData } from "@/lib/data";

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
    <footer className="space-y-2 text-center text-xs text-muted">
      {isDevData && <p className="rounded-xl bg-meme px-3 py-2 font-medium text-ink">{en.footer.devData}</p>}
      <p>{en.footer.disclaimer}</p>
    </footer>
  );
}
