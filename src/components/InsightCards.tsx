import { en } from "@/copy/en";
import type { Analysis } from "@/lib/engine/analyze";
import type { HoldingCosts } from "@/lib/engine/cashflows";
import type { Currency, MonthKey } from "@/lib/engine/types";
import { formatMoney, formatPct } from "@/lib/format";

interface Props {
  analysis: Analysis;
  buyMonth: MonthKey;
  currency: Currency;
  costs?: HoldingCosts;
  hasIndexBaseline: boolean;
  /** CPI change from purchase to end month, in %. */
  pricesRosePct: number | null;
}

// Pick the 2-3 counter-intuitive facts that apply to this result.
export default function InsightCards({ analysis, buyMonth, currency, costs, hasIndexBaseline, pricesRosePct }: Props) {
  const cards: string[] = [];

  if (analysis.inflationBreakEven !== null && pricesRosePct !== null) {
    // With a mortgage the money went in over many months, so this is not simply price growth × amount.
    const keepUp = analysis.inflationBreakEven - (analysis.totalPutIn - analysis.totalTakenOut);
    const pricesRose = pricesRosePct;
    if (keepUp > 0) {
      cards.push(en.insights.inflationTax(`${pricesRose.toFixed(0)}%`, buyMonth.slice(0, 4), formatMoney(keepUp, currency)));
    }
  }

  const rate = analysis.nominal.annualizedPct;
  if (rate !== null && rate > 0.5) {
    // Rule of 72 is an approximation; use the exact doubling time instead.
    const years = Math.log(2) / Math.log(1 + rate / 100);
    cards.push(en.insights.doubling(formatPct(rate, 1).replace("+", ""), years.toFixed(0)));
  }

  if (costs?.downPaymentPct !== undefined && costs.downPaymentPct < 100 && costs.mortgageYears) {
    cards.push(en.insights.mortgage);
  } else if (hasIndexBaseline) {
    cards.push(en.insights.dividends);
  }

  return (
    <section>
      <h2 className="mb-3 text-lg font-bold">{en.insights.title}</h2>
      <ul className="space-y-3">
        {cards.map((text, i) => (
          <li
            key={i}
            className={`rounded-2xl border-2 border-ink bg-white p-4 text-sm font-medium leading-relaxed shadow-[4px_4px_0_var(--color-ink)] ${
              i % 2 === 0 ? "-rotate-[0.6deg]" : "rotate-[0.6deg]"
            }`}
          >
            {text}
          </li>
        ))}
      </ul>
    </section>
  );
}
