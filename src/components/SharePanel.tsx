"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { en } from "@/copy/en";
import { track } from "@/lib/analytics";
<<<<<<< HEAD
import { appLinks, shareLinks, shareRoute, type ShareDevice } from "@/lib/share-links";
=======
import { shareLinks, shareRoute, type ShareDevice } from "@/lib/share-links";
>>>>>>> 0ac62b4bf620260eee28c842588e4f6b36548f35
import { shareQuery, type InvestmentValues } from "@/lib/url-state";
import BrandIcon from "./BrandIcon";

// Brand colors for the round buttons (Instagram's is its gradient).
const LINK_TARGETS: { id: "x" | "facebook" | "linkedin" | "whatsapp" | "reddit"; label: string; bg: string }[] = [
  { id: "x", label: "X", bg: "#000000" },
  { id: "facebook", label: "Facebook", bg: "#1877F2" },
  { id: "linkedin", label: "LinkedIn", bg: "#0A66C2" },
  { id: "whatsapp", label: "WhatsApp", bg: "#1FAF55" },
  { id: "reddit", label: "Reddit", bg: "#FF4500" },
];
const INSTAGRAM_BG = "linear-gradient(45deg, #F58529, #DD2A7B 50%, #8134AF)";

const tileClass = "group flex flex-col items-center gap-1.5 text-xs font-semibold";
const circleClass =
  "flex size-12 items-center justify-center rounded-full text-white shadow-[0_4px_0_rgb(20_26_46/0.25)] transition-transform group-hover:-translate-y-0.5 group-active:translate-y-0.5";

const PNG_PROBE = typeof File === "undefined" ? null : new File([""], "probe.png", { type: "image/png" });

function detectDevice(): ShareDevice {
  const phone = window.matchMedia("(pointer: coarse)").matches && navigator.maxTouchPoints > 0;
  return {
    phone,
    canShareFiles: !!PNG_PROBE && !!navigator.canShare?.({ files: [PNG_PROBE] }),
    canShareUrl: typeof navigator.share === "function",
  };
}

<<<<<<< HEAD
/**
 * Open an app link. If the app isn't installed the page stays in view, so fall back to the
 * web link in the same tab after a moment.
 */
function openApp(appUrl: string, webUrl: string) {
  const timer = window.setTimeout(() => {
    if (document.visibilityState === "visible") window.location.assign(webUrl);
  }, 1500);
  const cancel = () => {
    if (document.visibilityState === "hidden") window.clearTimeout(timer);
  };
  document.addEventListener("visibilitychange", cancel, { once: true });
  window.addEventListener("pagehide", () => window.clearTimeout(timer), { once: true });
  window.location.assign(appUrl);
}

=======
>>>>>>> 0ac62b4bf620260eee28c842588e4f6b36548f35
const isAbort = (error: unknown) => error instanceof DOMException && error.name === "AbortError";

function Tile({ label, bg, icon, children }: { label: string; bg: string; icon: ReactNode; children?: ReactNode }) {
  return (
    <>
      <span className={circleClass} style={{ background: bg }}>
        {icon}
      </span>
      {label}
      {children}
    </>
  );
}

export default function SharePanel({ values, headline }: { values: InvestmentValues; headline: string }) {
  const [showAmounts, setShowAmounts] = useState(false);
  const [copied, setCopied] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  const query = shareQuery(values, showAmounts);
  const storyImage = `/api/og?${query}&format=story`;
  const shareUrl = `${window.location.origin}/r?${query}`;
  const text = `${headline} ${en.share.cta}`;
  const links = shareLinks(shareUrl, text);

  // This panel only renders in the browser (it reads window above), so detect once up front.
  const [device] = useState(detectDevice);

  // iPhones only open the share sheet straight from a tap, so a download inside the tap handler
  // makes it fail. Fetch the image ahead of time (the preview above already warms the cache).
  const imageFile = useRef<File | null>(null);
  const wantsImage = device.phone && device.canShareFiles;
  useEffect(() => {
    imageFile.current = null;
    if (!wantsImage) return;
    let live = true;
    fetch(storyImage)
      .then((r) => r.blob())
      .then((blob) => {
        if (live) imageFile.current = new File([blob], "paper-rich.png", { type: "image/png" });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [storyImage, wantsImage]);

  function saveImage() {
    const a = document.createElement("a");
    a.href = storyImage;
    a.download = "paper-rich.png";
    a.click();
  }

  // Instagram has no web share link and only its app can post a Story. On a phone, hand the
  // image to the share sheet (pick Instagram, then Story); on a computer, save it and explain.
  async function shareToInstagram() {
    track("share", { method: "instagram", amounts: showAmounts });
    if (shareRoute("instagram", device) === "sheet-image") {
      try {
        const file =
          imageFile.current ??
          new File([await (await fetch(storyImage)).blob()], "paper-rich.png", { type: "image/png" });
        // Files only: some apps, Instagram among them, drop out of the sheet when text is attached.
        await navigator.share({ files: [file] });
        return;
      } catch (error) {
        if (isAbort(error)) return; // closed the sheet
      }
      saveImage();
      setHint(en.share.instagramHint);
      return;
    }
    saveImage();
    setHint(en.share.instagramDesktopHint);
  }

<<<<<<< HEAD
  // On a phone every button should land in the installed app, not a web page in the browser.
  // WhatsApp and X open their app composer; the rest go through the share sheet.
  async function shareLink(event: MouseEvent<HTMLAnchorElement>, id: (typeof LINK_TARGETS)[number]["id"]) {
    track("share", { method: id, amounts: showAmounts });
    const route = shareRoute(id, device);
    if (route === "web-link") return; // follow the link
    event.preventDefault();
    if (route === "app-link") {
      openApp(appLinks(shareUrl, text)[id as "whatsapp" | "x"], links[id]);
      return;
    }
    try {
      // Facebook ignores the text and builds the post from the link's preview.
      await navigator.share(id === "facebook" ? { url: shareUrl } : { text, url: shareUrl });
    } catch (error) {
      if (!isAbort(error)) window.location.assign(links[id]);
=======
  // Facebook's web sharer often fails in phone browsers; the share sheet opens the app instead.
  async function shareLink(event: MouseEvent<HTMLAnchorElement>, id: (typeof LINK_TARGETS)[number]["id"]) {
    track("share", { method: id, amounts: showAmounts });
    if (shareRoute(id, device) !== "sheet-link") return; // follow the link
    event.preventDefault();
    try {
      await navigator.share({ url: shareUrl });
    } catch (error) {
      if (!isAbort(error)) window.open(links[id], "_blank", "noopener,noreferrer");
>>>>>>> 0ac62b4bf620260eee28c842588e4f6b36548f35
    }
  }

  async function copyLink() {
    track("share", { method: "copy", amounts: showAmounts });
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(en.share.copy, shareUrl);
    }
  }

  return (
    <section className="rounded-3xl bg-card/85 p-4 shadow-[0_8px_0_var(--color-line)] sm:p-5">
      <div className="flex gap-4">
        <Image
          src={storyImage}
          alt={en.share.previewAlt}
          width={1080}
          height={1440}
          unoptimized
          className="w-24 shrink-0 self-start rounded-xl border-2 border-ink sm:w-28"
        />
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{en.share.panelTitle}</h2>
          <label className="mt-1 flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={showAmounts}
              onChange={(e) => setShowAmounts(e.target.checked)}
              className="size-5 accent-ink"
            />
            {en.share.showAmounts}
          </label>
          <p className="text-xs text-muted">{en.share.privacyNote}</p>
        </div>
      </div>

      <ul className="mt-5 grid grid-cols-4 gap-y-4">
        {LINK_TARGETS.slice(0, 2).map((t) => (
          <li key={t.id} className="flex justify-center">
            <a
              href={links[t.id]}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => shareLink(e, t.id)}
              className={tileClass}
            >
              <Tile label={t.label} bg={t.bg} icon={<BrandIcon name={t.id} className="size-5" />}>
                <span className="sr-only">{en.share.newTab}</span>
              </Tile>
            </a>
          </li>
        ))}
        <li className="flex justify-center">
          <button type="button" onClick={shareToInstagram} className={tileClass}>
            <Tile label="Instagram" bg={INSTAGRAM_BG} icon={<BrandIcon name="instagram" className="size-5" />} />
          </button>
        </li>
        {LINK_TARGETS.slice(2).map((t) => (
          <li key={t.id} className="flex justify-center">
            <a
              href={links[t.id]}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => shareLink(e, t.id)}
              className={tileClass}
            >
              <Tile label={t.label} bg={t.bg} icon={<BrandIcon name={t.id} className="size-5" />}>
                <span className="sr-only">{en.share.newTab}</span>
              </Tile>
            </a>
          </li>
        ))}
        <li className="flex justify-center">
          <button type="button" onClick={copyLink} className={tileClass} aria-live="polite">
            <Tile
              label={copied ? en.share.copied : en.share.copy}
              bg="#141A2E"
              icon={
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M10 14a4 4 0 0 0 5.66 0l3-3a4 4 0 0 0-5.66-5.66l-1 1M14 10a4 4 0 0 0-5.66 0l-3 3a4 4 0 0 0 5.66 5.66l1-1" />
                </svg>
              }
            />
          </button>
        </li>
        <li className="flex justify-center">
          <button
            type="button"
            onClick={() => {
              track("share", { method: "download", amounts: showAmounts });
              saveImage();
            }}
            className={tileClass}
          >
            <Tile
              label={en.share.download}
              bg="#4A5470"
              icon={
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" />
                </svg>
              }
            />
          </button>
        </li>
      </ul>

      <AnimatePresence>
        {hint && (
          <motion.p
            role="status"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 rounded-xl bg-meme px-3 py-2 text-center text-sm font-semibold"
          >
            {hint}
          </motion.p>
        )}
      </AnimatePresence>
    </section>
  );
}
