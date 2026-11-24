import type { AssetClass, Market } from "@/data/markets";
import type { Tier, CommentKey } from "@/lib/verdict";

// All user-facing English copy lives here. When Chinese arrives, add zh.ts with the
// same shape (written natively, not translated) and wire up next-intl routing.

// Names use a non-breaking space in "S&P 500" so it never splits across lines.
// `phrase` reads naturally mid-sentence: "Did you beat inflation and the S&P 500?"
export const baselineNames: Record<string, { full: string; short: string; phrase: string }> = {
  "us-tbill": { full: "Savings (3-month T-bills)", short: "Savings", phrase: "a savings account" },
  "us-house": { full: "Average US home (Case-Shiller)", short: "Avg US home", phrase: "the average US home" },
  "us-sp500": { full: "S&P\u00a0500, dividends reinvested", short: "S&P\u00a0500", phrase: "the S&P\u00a0500" },
  "us-gold": { full: "Gold", short: "Gold", phrase: "gold" },
  "ca-gic-1y": { full: "1-year GIC (big-bank rate)", short: "GIC", phrase: "a GIC" },
  "ca-house": { full: "Average Canadian home", short: "Avg CA home", phrase: "the average Canadian home" },
  "ca-tsx": { full: "TSX, dividends reinvested", short: "TSX", phrase: "the TSX" },
  "ca-sp500": { full: "S&P\u00a0500 in CAD, dividends reinvested", short: "S&P\u00a0500", phrase: "the S&P\u00a0500" },
  "ca-gold": { full: "Gold in CAD", short: "Gold", phrase: "gold" },
};

export const en = {
  hero: {
    kicker: "The investment reality check",
    title: "Did it make you rich, or just paper rich?",
    body: "A number that went up isn't a win. We check yours against inflation and against what most people would have done with the same money.",
  },
  form: {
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
    amountHint: "Shorthand works: 400k, 1.2m",
    extras: "Add real-world costs (optional)",
    extrasHint: "Mortgage, fees, upkeep, rent. Leave blank to skip.",
    sold: "Already sold it?",
    soldIn: "Sold in",
    downPayment: "Down payment (%)",
    rate: "Mortgage rate (%)",
    term: "Mortgage term (years)",
    fees: "One-time buying fees (% of price)",
    upkeep: "Yearly upkeep and taxes (% of price)",
    rent: "Monthly rent received or saved",
    submit: "Judge my investment",
    errors: {
      paid: "Enter what you paid, e.g. 350k.",
      worth: "Enter what it's worth, e.g. 600k.",
      order: "The end date has to be after you bought it.",
      range: (first: string, last: string) => `We have data from ${first} to ${last}.`,
      percent: "Percentages go from 0 to 100.",
      term: "Mortgage term should be between 1 and 50 years.",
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
    inflation: "Inflation line (just keeping up)",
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
    lines: {
      "actually-rich": () => "You beat inflation and everything most people would have done instead. Screenshot this.",
      "rich-ish": (rival: string, amount: string) => `You beat inflation. ${rival} beat you by ${amount}.`,
      "paper-rich": () => "The number went up. Your buying power didn't.",
      "not-even-paper": () => "It's down even on paper. At least it's a great story.",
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
    subject: (year: string, asset: AssetClass) =>
      `My ${year} ${({ house: "home", stocks: "stocks", gold: "gold", other: "investment" } as const)[asset]}`,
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
    panelTitle: "Share it",
    showAmounts: "Show my amounts",
    privacyNote: "Off: only percentages are shared, and the link hides your amounts.",
    native: "Share",
    download: "Download image",
    copy: "Copy link",
    copied: "Link copied",
    previewAlt: "Preview of your share image",
    landingKicker: "Someone checked their investment",
    landingCta: "Check yours",
    landingNote: "Takes 30 seconds. Nothing you type leaves your browser.",
  },
  again: "Try another investment",
  footer: {
    disclaimer: "For education and fun. Not financial advice.",
    devData: "Development preview: these charts use made-up sample data until the real data lands.",
  },
};
