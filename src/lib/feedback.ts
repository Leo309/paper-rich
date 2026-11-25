/**
 * A mailto: link to the site's inbox, optionally with a prefilled subject and body.
 * encodeURIComponent, not URLSearchParams: the latter turns spaces into "+", which
 * several mail apps show literally.
 */
export function feedbackMailto(address: string, fields: { subject?: string; body?: string } = {}): string {
  const query = (["subject", "body"] as const)
    .filter((key) => fields[key])
    .map((key) => `${key}=${encodeURIComponent(fields[key] as string)}`)
    .join("&");
  return `mailto:${address}${query ? `?${query}` : ""}`;
}
