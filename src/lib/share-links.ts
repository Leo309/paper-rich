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
