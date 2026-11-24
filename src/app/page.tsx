import { Suspense } from "react";
import Calculator from "@/components/Calculator";
import HomeFallback from "@/components/HomeFallback";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";

export default function Home() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-xl flex-col gap-6 px-4 pb-16 pt-5 sm:pt-10">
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
