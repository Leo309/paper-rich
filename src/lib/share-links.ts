export type SharePlatform = "x" | "facebook" | "linkedin" | "whatsapp" | "reddit";

/**
 * One-tap "share intent" links. Each platform opens a prefilled post in a new tab, no SDKs
 * or app keys needed. Facebook and LinkedIn ignore text and build the preview from the link's
 * OG tags (our /r page), so they get the URL only.
 * Instagram has no web share link: it is handled with the device share sheet instead.
 */
export function shareLinks(url: string, text: string): Record<SharePlatform, string> {
  const build = (base: string, params: Record<string, string>) => `${base}?${new URLSearchParams(params)}`;
  return {
    x: build("https://x.com/intent/post", { text, url }),
    facebook: build("https://www.facebook.com/sharer/sharer.php", { u: url }),
    linkedin: build("https://www.linkedin.com/sharing/share-offsite/", { url }),
    whatsapp: build("https://wa.me/", { text: `${text} ${url}` }),
    reddit: build("https://www.reddit.com/submit", { url, title: text }),
  };
}

/**
 * App links that open the installed app's composer directly on a phone. Web share links open
 * in the browser instead: phones only hand a link to an app on some taps, never in a new tab.
 */
export function appLinks(url: string, text: string): Record<"whatsapp" | "x", string> {
  const message = `${text} ${url}`;
  return {
    whatsapp: `whatsapp://send?${new URLSearchParams({ text: message })}`,
    x: `twitter://post?${new URLSearchParams({ message })}`,
  };
}

export type ShareRoute = "web-link" | "app-link" | "sheet-link" | "sheet-image" | "save-image";

export interface ShareDevice {
  /** A touch-first device (phone or tablet), where the system share sheet lists installed apps. */
  phone: boolean;
  canShareFiles: boolean;
  canShareUrl: boolean;
}

/**
 * How a button should share on this device.
 * - Instagram has no web share link, and only its app can post a Story. On a phone the share
 *   sheet hands it the image (pick Instagram, then Story); on a computer we save the image.
 * - WhatsApp and X have app links that open their composer prefilled, so phones use those.
 * - Facebook, LinkedIn and Reddit have no compose app link and their web sharers stay in the
 *   browser, so phones use the share sheet, which lists the installed apps.
 * - Computers use the web links.
 */
export function shareRoute(platform: SharePlatform | "instagram", device: ShareDevice): ShareRoute {
  if (platform === "instagram") return device.phone && device.canShareFiles ? "sheet-image" : "save-image";
  if (!device.phone) return "web-link";
  if (platform === "whatsapp" || platform === "x") return "app-link";
  return device.canShareUrl ? "sheet-link" : "web-link";
}
