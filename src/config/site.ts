// Single source of truth for branding: every page, the share images and metadata read it.
// Not "Paper Money": Schwab's thinkorswim uses "paperMoney®" for its trading simulator.
export const siteConfig = {
  name: "Paper Rich",
  publisher: "SKYNEX",
  // The legal entity that operates the site (named in the privacy policy and terms).
  // Taken from the previous site's metadata — confirm it matches the incorporation record.
  legalName: "SKYNEX GLOBAL COMMERCE & TECH INC",
  contactUrl: "https://www.skynexdigital.com",
  // Registered on Cloudflare; the old realreturns.skynexdigital.com redirects here once live.
  url: "https://paperrich.app",
} as const;
