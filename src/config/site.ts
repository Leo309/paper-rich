// Single source of truth for branding: every page, the share images and metadata read it.
// Not "Paper Money": Schwab's thinkorswim uses "paperMoney®" for its trading simulator.
export const siteConfig = {
  name: "Paper Rich",
  publisher: "SKYNEX",
  // Registered on Cloudflare; the old realreturns.skynexdigital.com redirects here once live.
  url: "https://paperrich.app",
} as const;
