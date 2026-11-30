import type { AssetClass, Market } from "@/data/markets";
import type { HoldingCosts } from "@/lib/engine/cashflows";
import type { Tier, CommentKey } from "@/lib/verdict";
import { US_METROS } from "@/data/us-metros";

// All user-facing English copy lives here. When Chinese arrives, add zh.ts with the
// same shape (written natively, not translated) and wire up next-intl routing.

// Names use a non-breaking space in "S&P 500" so it never splits across lines.
// `phrase` reads naturally mid-sentence: "Did you beat inflation and the S&P 500?"
export const baselineNames: Record<string, { full: string; short: string; phrase: string }> = {
  "us-tbill": { full: "Savings (3-month T-bills)", short: "Savings", phrase: "a savings account" },
  "us-house": { full: "Average US home (FHFA)", short: "Avg US home", phrase: "the average US home" },
  "us-sp500": { full: "S&P\u00a0500, dividends reinvested", short: "S&P\u00a0500", phrase: "the S&P\u00a0500" },
  "us-gold": { full: "Gold", short: "Gold", phrase: "gold" },
  "ca-gic-1y": { full: "1-year GIC (big-bank rate)", short: "GIC", phrase: "a GIC" },
  "ca-house": { full: "Average Canadian home", short: "Avg CA home", phrase: "the average Canadian home" },
  "ca-tsx": { full: "TSX, dividends reinvested", short: "TSX", phrase: "the TSX" },
  "ca-sp500": { full: "S&P\u00a0500 in CAD, dividends reinvested", short: "S&P\u00a0500", phrase: "the S&P\u00a0500" },
  "ca-gold": { full: "Gold in CAD", short: "Gold", phrase: "gold" },
};

type BaselineName = { full: string; short: string; phrase: string };

/** A US metro's short name ("Seattle, WA"), or null for an unknown code. */
export function cityLabel(city: string): string | null {
  return US_METROS.find((m) => m.id === city)?.short ?? null;
}

/** The city alone ("Seattle"), for running text like "My 2010 Seattle home". */
export function cityName(city: string): string | null {
  return cityLabel(city)?.replace(/, [A-Z]{2}$/, "") ?? null;
}

/** Display names for any baseline id, including a city's average home ("us-metro-42644"). */
export function baselineName(id: string): BaselineName {
  const fixed = baselineNames[id];
  if (fixed) return fixed;
  const city = id.startsWith("us-metro-") ? id.slice("us-metro-".length) : null;
  const label = city ? cityLabel(city) : null;
  if (city && label) {
    const name = cityName(city) as string;
    return { full: `Average ${label} home (FHFA)`, short: `Avg ${name} home`, phrase: `the average ${name} home` };
  }
  return { full: id, short: id, phrase: id };
}

export const en = {
  hero: {
    kicker: "The investment reality check",
    title: "Did it make you rich, or just paper rich?",
    // Same headline split so "paper rich" can get the highlighter treatment.
    titleParts: ["Did it make you rich, or just ", "paper rich", "?"] as const,
    body: "A number that went up isn't a win. We check yours against inflation and against what most people would have done with the same money.",
  },
  form: {
    // The form reads as one sentence: "In [2010], I bought [a home] in [the US] for [$350k]. ..."
    sentence: {
      in: "In",
      bought: ", I bought",
      inMarket: "in",
      for: "for",
      today: ". Today it's worth",
      soldIn: ". I sold it in",
      soldFor: "for",
      end: ".",
    },
    assetPhrases: { house: "a home", stocks: "stocks", gold: "gold", other: "something else" } satisfies Record<
      AssetClass,
      string
    >,
    marketPhrases: { us: "the US", ca: "Canada" } satisfies Record<Market, string>,
    // For a home the "where" blank also offers US cities (their own average home to beat).
    place: {
      anywhere: { us: "Anywhere in the US (national average)", ca: "Anywhere in Canada (national average)" } satisfies Record<
        Market,
        string
      >,
      usCities: "US cities",
      canada: "Canada",
    },
    aria: {
      year: "Year you bought it",
      asset: "What you bought",
      market: "Country",
      place: "Country or city",
      paid: "What you paid",
      worth: "What it's worth now",
      soldYear: "Year you sold it",
    },
    racing: "We'll race it against",
    inflation: "Inflation",
    fineTune: "Fine-tune",
    fineTuneHint: "Month, already sold, fees",
    buyMonth: "Month you bought it",
    market: "Where",
    markets: { us: "United States", ca: "Canada" } satisfies Record<Market, string>,
    asset: "What did you buy?",
    assets: { house: "A home", stocks: "Stocks", gold: "Gold", other: "Something else" } satisfies Record<
      AssetClass,
      string
    >,
    bought: "When did you buy it?",
    month: "Month",
    year: "Year",
    paid: "What you paid",
    worth: "What it's worth now",
    worthSold: "What you sold it for",
    amountHint: "Commas are added for you. On a keyboard, 400k or 1.2m works too",
    // Indexes publish on different lags; "today" means the latest month all of them cover.
    dataThrough: (month: string) => `"Today" uses data through ${month}`,
    // The optional costs section, worded for each kind of asset (same math underneath).
    extras: {
      house: "Add mortgage, fees, upkeep and rent (optional)",
      stocks: "Add fees and cash dividends (optional)",
      gold: "Add dealer premium and storage (optional)",
      other: "Add fees and income (optional)",
    } satisfies Record<AssetClass, string>,
    extrasHint: {
      house: "Leave blank to skip. Rent saved by living there counts too.",
      stocks: "Leave blank to skip. Reinvested dividends are already in today's value, so only add dividends you took as cash.",
      gold: "Leave blank to skip.",
      other: "Leave blank to skip.",
    } satisfies Record<AssetClass, string>,
    sold: "Already sold it?",
    soldIn: "Sold in",
    costLabels: {
      house: {
        downPaymentPct: "Down payment (%)",
        mortgageRatePct: "Mortgage rate (%)",
        mortgageYears: "Mortgage term (years)",
        upfrontFeesPct: "Closing costs and taxes (% of price)",
        annualHoldingCostPct: "Yearly upkeep, insurance, property tax (% of price)",
        monthlyRentIncome: "Monthly rent received or saved",
      },
      stocks: {
        upfrontFeesPct: "Trading fees when buying (% of amount)",
        annualHoldingCostPct: "Yearly fund fees / expense ratio (%)",
        monthlyRentIncome: "Dividends taken as cash, per month",
      },
      gold: {
        upfrontFeesPct: "Dealer premium over spot (% of price)",
        annualHoldingCostPct: "Yearly storage and insurance (% of price)",
      },
      other: {
        upfrontFeesPct: "One-time fees (% of price)",
        annualHoldingCostPct: "Yearly costs (% of price)",
        monthlyRentIncome: "Monthly income received",
      },
      // Widened on purpose so the form can look labels up by any cost key.
    } as Record<AssetClass, Partial<Record<keyof HoldingCosts, string>>>,
    submit: "Judge it",
    errors: {
      paid: "Enter what you paid, e.g. 350k.",
      worth: "Enter what it's worth, e.g. 600k.",
      order: "The end date has to be after you bought it.",
      range: (first: string, last: string) => `We have data from ${first} to ${last}.`,
      percent: "Percentages go from 0 to 100.",
      term: "Mortgage term should be between 1 and 50 years.",
      cityLoad: "Couldn't load that city's prices. Check your connection and try again.",
    },
  },
  guess: {
    kicker: "Before the reveal",
    question: (rival: string) => `Did you beat inflation and ${rival}?`,
    yes: "Obviously",
    no: "Probably not",
    skip: "Skip, just show me",
    results: {
      right: "You called it.",
      half: "Half right. You did beat inflation, though.",
      wrong: "Nope. Confidence was high, though.",
      humble: "Too humble. You actually won.",
    },
  },
  race: {
    paper: "On paper",
    real: "After inflation",
    you: "You",
    youNote: "Your line is smoothed: we only know your start and end values.",
    inflation: "Inflation line",
    inflationZone: "below this: losing buying power",
    replay: "Replay",
    comments: {
      start: () => "Day one. Feeling smart.",
      end: () => "Final whistle.",
      overtaken: (name: string) => `${name} just passed you. Rude.`,
      belowInflation: () => "Under the inflation line. You're losing buying power.",
      leading: () => "You're in front. Don't get cocky.",
      chasing: (name: string) => `${name} is out in front. Keep coming.`,
    } satisfies Record<CommentKey, (name: string) => string>,
  },
  verdict: {
    stamps: {
      "actually-rich": "Not paper rich",
      "rich-ish": "Paper rich-ish",
      "paper-rich": "Paper rich",
      "not-even-paper": "Ouch",
    } satisfies Record<Tier, string>,
    titles: {
      "actually-rich": "Actually rich.",
      "rich-ish": "Rich-ish.",
      "paper-rich": "Paper rich.",
      "not-even-paper": "Not even paper rich.",
    } satisfies Record<Tier, string>,
    // One meme line under the big verdict: short enough to read in a screenshot.
    lines: {
      "actually-rich": () => "Beat inflation and everything most people would have done instead. Screenshot this.",
      "rich-ish": (rival: string) => `You beat inflation. Then ${rival} lapped you.`,
      "paper-rich": () => "The number went up. Your buying power didn't.",
      "not-even-paper": () => "It's down even on paper. At least it's a great story.",
    },
    // The dollar gap against the S&P 500, with the same money on the same dates.
    sp500: {
      lostLabel: "The S&P\u00a0500 beat you by",
      wonLabel: "You beat the S&P\u00a0500 by",
      lost: "Same money, same dates, in a boring index fund.",
      won: "Most fund managers can't say that.",
    },
    score: (beaten: number, total: number) => `You beat ${beaten} of ${total}`,
    realGain: "Real gain, after inflation",
    paperGain: "On paper",
    perYear: "a year",
  },
  bars: { title: "Same money, same dates. Where it ended up." },
  list: {
    title: "Head to head",
    win: "You win",
    lose: "You lose",
    tie: "Tie",
    insufficient: "Not enough data",
    national: "You vs the national average",
    local: "You vs your city's average",
  },
  insights: {
    title: "Things nobody tells you",
    inflationTax: (pct: string, since: string, amount: string) =>
      `Prices rose ${pct} since ${since}. The first ${amount} of any gain only kept up with inflation.`,
    doubling: (rate: string, years: string) =>
      `At ${rate} a year, money doubles every ${years} years. "It doubled!" can be slower than it sounds.`,
    mortgage:
      "Mortgage payments count as money you put in, and every comparison got the same payments on the same months. Leverage cuts both ways.",
    dividends:
      "Index numbers here include reinvested dividends. Skip those and you'd badly undersell what the market did.",
  },
  share: {
    subject: (year: string, asset: AssetClass, city?: string | null) =>
      `My ${year} ${city ? `${city} ` : ""}${({ house: "home", stocks: "stocks", gold: "gold", other: "investment" } as const)[asset]}`,
    lines: {
      "actually-rich": () => "Beat inflation and everything else.",
      "rich-ish": (rival: string) => `Beat inflation. Lost to ${rival}.`,
      "paper-rich": () => "Up on paper. Down in real life.",
      "not-even-paper": () => "Down even on paper.",
    } satisfies Record<Tier, (rival: string) => string>,
    realGain: "real gain, after inflation",
    onPaper: "on paper",
    me: "Me",
    won: "I won",
    lost: "I lost",
    cta: "Did yours actually make you rich?",
    panelTitle: "Share your verdict",
    showAmounts: "Show my amounts",
    privacyNote: "Off: only percentages are shared, and the link hides your amounts.",
    download: "Save image",
    copy: "Copy link",
    copied: "Copied!",
    newTab: "(opens in a new tab)",
    instagramHint: "Image saved. Open Instagram and add it to your Story or a post.",
    instagramDesktopHint:
      "Image saved. Instagram only posts Stories from its phone app: open this page on your phone and tap Instagram, or send yourself the image.",
    previewAlt: "Preview of your share image",
    landingKicker: "Someone checked their investment",
    landingCta: "Check yours",
    landingNote: "Takes 30 seconds. No sign-up, and we don't store what you type.",
  },
  again: "Try another investment",
  // Under the result: the moment people most want to argue with the numbers.
  feedback: {
    line: "Think our math is paper-thin?",
    cta: "Tell us",
    subject: "Your math is wrong, here's why",
    body: (resultUrl: string) =>
      `Here's what looks off:\n\n\n---\nMy result: ${resultUrl}\n(This link holds the numbers I typed. Delete it if you'd rather not share them.)`,
  },
  // Long-tail pages: /home-prices (hub), /home-prices/<place>, /methodology.
  // Built by src/lib/home-price-page.ts; the FAQ text is also the page's structured data.
  homePrices: {
    nav: "Home prices by city",
    hub: {
      title: "Did buying a home make you rich? 100 US cities, after inflation",
      metaTitle: "Home prices vs inflation in 100 US cities",
      description:
        "How much a typical home in 100 US cities really gained after inflation, by the year it was bought, next to the S&P 500. FHFA data, updated quarterly.",
      intro: (through: string) =>
        `What a typical home bought in January of each year was worth by ${through}, after inflation. Price only: no mortgage, rent or costs. Tap a place for every year, with the S&P 500 next to it.`,
      national: "Whole country",
      cities: "US cities",
      city: "City",
      since: (year: number) => `Bought ${year}`,
      sortNote: (year: number) => `Sorted by real gain for a ${year} buyer. Every number is after inflation.`,
      canadaNote:
        "Canadian cities are coming once we have city data we're allowed to use. Canada as a whole is here today.",
    },
    place: {
      metaTitle: (label: string, from: number, to: number) => `${label} home prices vs inflation, ${from}–${to}`,
      title: (short: string, national: boolean) =>
        `Did buying a home in ${national ? (short === "US" ? "the US" : "Canada") : short} make you rich?`,
      kicker: (label: string, from: number, to: number) => `${label} home prices vs inflation, ${from}–${to}`,
      homePhrase: (short: string, national: boolean) =>
        national ? `The average ${short} home` : `A typical ${short} home`,
      description: (homePhrase: string, year: number, paper: string, real: string, rivalName: string, rival: string) =>
        `${homePhrase} bought in ${year}: ${paper} on paper, ${real} after inflation. ${rivalName}: ${rival} after inflation. Every purchase year, from real data.`,
      answer: (homePhrase: string, year: number, through: string, paper: string, real: string, perYear: string) =>
        `${homePhrase} bought in January ${year} had gained ${paper} by ${through}. After inflation, that's ${real} in real buying power (${perYear} a year).`,
      rivalLine: (rivalPhrase: string, real: string, homeWon: boolean) =>
        `The same money in ${rivalPhrase}: ${real} after inflation, so the home ${homeWon ? "won" : "lost"}.`,
      facts: "Quick facts",
      best: (year: number, real: string) => `Best year to have bought (held 5+ years): ${year}, ${real} after inflation.`,
      worst: (year: number, real: string) => `Worst year to have bought (held 5+ years): ${year}, ${real} after inflation.`,
      losing: (years: string) => `Buyers from ${years} are still behind inflation.`,
      noLosing: "Every buyer since the data starts is ahead of inflation (before costs).",
      rivalCount: (rivalName: string, wins: number, total: number) =>
        `${rivalName} did better than the home for ${wins} of ${total} purchase years.`,
      vsNational: (short: string, year: number, real: string, nationalReal: string, beat: boolean) =>
        `For a ${year} buyer, ${short} ${beat ? "beat" : "trailed"} the average US home: ${real} vs ${nationalReal} after inflation.`,
      cta: "Check your own home",
      ctaBody:
        "Plug in what you paid and what it's worth now. Add your mortgage, fees, upkeep and rent, and see if you're really rich or just paper rich.",
      table: "Every purchase year, held until today",
      tableNote: (through: string) =>
        `Bought in January of each year, held to ${through}. Price only, before mortgage, rent and costs. Green beat inflation, red didn't.`,
      bought: "Bought",
      onPaper: "Home, on paper",
      afterInflation: "Home, real",
      realSuffix: "real",
      related: "More places",
      allCities: "All 100 US cities",
      metroSource: "U.S. Federal Housing Finance Agency (FHFA) House Price Index, purchase-only, 100 largest metros",
      source: (source: string, through: string) => `Source: ${source}. Data through ${through}.`,
      methodology: "How we calculate",
    },
    faq: {
      title: "Questions people ask",
      beatInflation: (short: string) => `Did ${short} home prices beat inflation?`,
      beatInflationA: (homePhrase: string, a: { year: number; real: string }, b: { year: number; real: string } | null, losing: string) =>
        `${homePhrase} bought in ${a.year} is ${a.real} after inflation${b ? `, and one bought in ${b.year} is ${b.real}` : ""}. ${losing}`,
      vsRival: (rivalPhrase: string, short: string) => `Would ${rivalPhrase} have done better than a ${short} home?`,
      vsRivalA: (count: string, year: number, rivalPhrase: string, rivalReal: string, homeReal: string) =>
        `${count} For a ${year} buyer, ${rivalPhrase} is ${rivalReal} after inflation, against ${homeReal} for the home (price only, no mortgage).`,
      worstYear: (place: string) => `What was the worst year to buy a home in ${place}?`,
      costs: "Do these numbers include the mortgage, rent and costs?",
      costsA:
        "No. They track the price of a typical home only. A mortgage magnifies gains and losses, while fees, property tax, upkeep and insurance eat into them, and living in the home saves rent. The Paper Rich calculator adds all of that to your own numbers.",
      data: "Where does the data come from?",
      dataA: (source: string, through: string) =>
        `${source}, through ${through}. Inflation is the official consumer price index. Stocks include reinvested dividends.`,
    },
    methodology: {
      title: "How Paper Rich calculates",
      metaTitle: "Methodology and data sources",
      description:
        "How Paper Rich compares an investment with inflation and with the S&P 500, homes and savings: the math, every data source, and the limits.",
    },
  },
  footer: {
    contact: "Anything to share? Brags, rants, typos →",
    disclaimer: "For education and fun. Not financial advice. Past returns don't predict future ones.",
    sources:
      "Data: BLS, Federal Reserve, FHFA, Robert Shiller, World Bank, Statistics Canada, Bank of Canada, BIS, BlackRock iShares.",
    // FHFA's terms ask for this exact notice wherever its data is used.
    fhfa: "This product uses FHFA data but is neither endorsed nor certified by FHFA.",
    privacy: "Privacy",
    terms: "Terms",
  },
};
