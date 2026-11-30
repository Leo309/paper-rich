import { siteConfig } from "@/config/site";
import { en } from "@/copy/en";
import { METRO_PLACES, NATIONAL_PLACES } from "@/lib/home-prices";

// llms.txt (llmstxt.org): a plain map of the site for AI assistants and answer engines.
export const dynamic = "force-static";

export function GET() {
  const url = siteConfig.url;
  const lines = [
    `# ${siteConfig.name}`,
    "",
    `> ${en.hero.title} ${en.hero.body} Free, no sign-up, US and Canada, real historical data.`,
    "",
    "## Tools",
    `- [Investment reality check](${url}/): enter when you bought, what you paid and what it's worth now (a home, stocks, gold or anything else). It shows the real gain after inflation and how the same money would have done in savings, the S&P 500, the average home or gold, with the same cash flows (mortgage, fees, rent optional).`,
    "",
    "## Home prices vs inflation",
    `- [${en.homePrices.hub.metaTitle}](${url}/home-prices): real (inflation-adjusted) home price gains by purchase year for 100 US metro areas.`,
    ...NATIONAL_PLACES.map((p) => `- [${p.official}](${url}/home-prices/${p.slug})`),
    ...METRO_PLACES.map((p) => `- [${p.label}](${url}/home-prices/${p.slug})`),
    "",
    "## About",
    `- [${en.homePrices.methodology.title}](${url}/methodology): formulas, comparisons and every data source.`,
    `- [Privacy](${url}/privacy)`,
    `- [Terms](${url}/terms)`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8" } });
}
