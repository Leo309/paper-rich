"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { trackPageView } from "@/lib/analytics";

// One sanitized page view per route (path only — query changes are calculator state, not pages).
export default function PageViews() {
  const pathname = usePathname();
  useEffect(() => {
    // gtag loads after hydration; wait a moment on the first view so the hit is not lost.
    const timer = setTimeout(trackPageView, window.gtag ? 0 : 1500);
    return () => clearTimeout(timer);
  }, [pathname]);
  return null;
}
