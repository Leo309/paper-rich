import type { Metadata } from "next";
import { Suspense } from "react";
import Calculator from "@/components/Calculator";
import HomeFallback from "@/components/HomeFallback";
import JsonLd from "@/components/JsonLd";
import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

// Calculator inputs live in the query string, so every filled-in link is a different URL.
// Point them all at the bare homepage so search engines index one page. Set here, not in the
// layout, because a canonical in the layout would be inherited by pages that set none.
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Tells search and answer engines what the tool is: a free finance calculator.
const structured = [
  {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: siteConfig.name,
    url: siteConfig.url,
    description: en.hero.body,
    applicationCategory: "FinanceApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: siteConfig.legalName, url: siteConfig.url, email: siteConfig.contactEmail },
  },
];

export default function Home() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-6 px-4 pb-16 pt-5 sm:pt-10">
      <JsonLd data={structured} />
      <SiteHeader />
      {/* The calculator reads its inputs from the URL, which needs a Suspense boundary to prerender.
          The fallback is the real headline and form, so the static HTML is complete. */}
      <Suspense fallback={<HomeFallback />}>
        <Calculator />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
