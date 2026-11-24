"use client";

import Image from "next/image";
import { useState } from "react";
import { en } from "@/copy/en";
import { track } from "@/lib/analytics";
import { shareQuery, type InvestmentValues } from "@/lib/url-state";

export default function SharePanel({ values, headline }: { values: InvestmentValues; headline: string }) {
  const [showAmounts, setShowAmounts] = useState(false);
  const [copied, setCopied] = useState(false);
  const query = shareQuery(values, showAmounts);
  const storyImage = `/api/og?${query}&format=story`;
  const shareUrl = () => `${window.location.origin}/r?${query}`;

  async function nativeShare() {
    track("share", { method: "native", amounts: showAmounts });
    const text = `${headline} ${en.share.cta}`;
    try {
      // Prefer sharing the image itself (best for Instagram/WhatsApp); fall back to the link.
      const blob = await (await fetch(storyImage)).blob();
      const file = new File([blob], "paper-rich.png", { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text, url: shareUrl() });
        return;
      }
      if (navigator.share) {
        await navigator.share({ text, url: shareUrl() });
        return;
      }
    } catch {
      // The user cancelled the share sheet, or sharing is unavailable: fall through to copying.
    }
    await copyLink(false);
  }

  async function copyLink(trackIt = true) {
    if (trackIt) track("share", { method: "copy", amounts: showAmounts });
    try {
      await navigator.clipboard.writeText(shareUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(en.share.copy, shareUrl());
    }
  }

  return (
    <section className="rounded-3xl bg-card/85 p-4 shadow-[0_8px_0_var(--color-line)] sm:p-5">
      <h2 className="text-lg font-bold">{en.share.panelTitle}</h2>
      <div className="mt-3 flex flex-col gap-4 sm:flex-row">
        <Image
          src={storyImage}
          alt={en.share.previewAlt}
          width={1080}
          height={1440}
          unoptimized
          className="mx-auto w-44 shrink-0 rounded-xl border-2 border-ink sm:mx-0"
        />
        <div className="flex flex-1 flex-col gap-3">
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={showAmounts}
              onChange={(e) => setShowAmounts(e.target.checked)}
              className="size-5 accent-ink"
            />
            {en.share.showAmounts}
          </label>
          <p className="-mt-2 text-xs text-muted">{en.share.privacyNote}</p>
          <button
            type="button"
            onClick={nativeShare}
            className="h-12 rounded-2xl bg-ink font-semibold text-meme shadow-[0_5px_0_#000] active:translate-y-1"
          >
            {en.share.native}
          </button>
          <div className="grid grid-cols-2 gap-2">
            <a
              href={storyImage}
              download="paper-rich.png"
              onClick={() => track("share", { method: "download", amounts: showAmounts })}
              className="flex h-11 items-center justify-center rounded-xl border-2 border-ink text-sm font-semibold"
            >
              {en.share.download}
            </a>
            <button
              type="button"
              onClick={() => copyLink()}
              aria-live="polite"
              className="h-11 rounded-xl border-2 border-ink text-sm font-semibold"
            >
              {copied ? en.share.copied : en.share.copy}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
