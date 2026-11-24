"use client";

import Link from "next/link";
import { useEffect } from "react";
import { en } from "@/copy/en";
import { track } from "@/lib/analytics";

// Client island on the share landing page: records the visit and the click-through,
// which together give the share loop's conversion rate.
export default function LandingCta({ tier }: { tier: string }) {
  useEffect(() => {
    track("share_landing_view", { tier });
  }, [tier]);

  return (
    <Link
      href="/"
      onClick={() => track("share_landing_cta", { tier })}
      className="flex h-14 w-full items-center justify-center rounded-2xl bg-ink font-meme text-xl uppercase tracking-wider text-meme shadow-[0_6px_0_#000] active:translate-y-1"
    >
      {en.share.landingCta}
    </Link>
  );
}
