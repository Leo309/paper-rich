import { baselineName, cityName, en } from "@/copy/en";
import type { AssetClass } from "@/data/markets";
import type { Analysis } from "@/lib/engine/analyze";
import type { Currency, MonthKey } from "@/lib/engine/types";
import { formatMoney, formatPct } from "@/lib/format";
import { verdictFor, type Tier } from "@/lib/verdict";

export interface ShareSummary {
  subject: string;
  tier: Tier;
  title: string;
  line: string;
  realGain: string;
  paperGain: string;
  /** Each baseline's paper gain on the same money, and whether the user beat it. */
  rows: { name: string; gain: string; won: boolean }[];
  /** Only present when the user chose to show money amounts. */
  amounts: { putIn: string; endValue: string } | null;
}

interface Input {
  asset: AssetClass;
  buyMonth: MonthKey;
  currency: Currency;
  analysis: Analysis;
  showAmounts: boolean;
  /** US metro (CBSA code) of a US home, named in the subject. */
  city?: string;
}

/** Everything the share image and the share landing page say, in one place. */
export function buildShareSummary({ asset, buyMonth, currency, analysis, showAmounts, city }: Input): ShareSummary {
  const verdict = verdictFor(analysis);
  const worst = analysis.baselines.find((b) => b.id === verdict.worstBaselineId);
  const gainOn = (endValue: number) =>
    formatPct(((endValue + analysis.totalTakenOut) / analysis.totalPutIn - 1) * 100);

  return {
    subject: en.share.subject(buyMonth.slice(0, 4), asset, city ? cityName(city) : null),
    tier: verdict.tier,
    title: en.verdict.titles[verdict.tier],
    line: en.share.lines[verdict.tier](worst ? baselineName(worst.id).phrase : ""),
    realGain: analysis.real.gainPct === null ? "—" : formatPct(analysis.real.gainPct),
    paperGain: formatPct(analysis.nominal.gainPct),
    rows: analysis.baselines
      .filter((b) => b.endValue !== null)
      .map((b) => ({
        name: baselineName(b.id).short,
        gain: gainOn(b.endValue as number),
        won: b.outcome === "win" || b.outcome === "tie",
      })),
    amounts: showAmounts
      ? { putIn: formatMoney(analysis.totalPutIn, currency), endValue: formatMoney(analysis.nominal.endValue, currency) }
      : null,
  };
}
