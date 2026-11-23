"use client";

import { parseAsFloat, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useMemo, useState } from "react";
import { baselineNames, en } from "@/copy/en";
import { markets, selectBaselines } from "@/data/markets";
import { shadeFor } from "@/lib/colors";
import { allSeries } from "@/lib/data";
import { analyzeInvestment } from "@/lib/engine/analyze";
import type { HoldingCosts } from "@/lib/engine/cashflows";
import { toBaseMonthMoney } from "@/lib/engine/real";
import { buildTimeline } from "@/lib/engine/timeline";
import { verdictFor } from "@/lib/verdict";
import BaselineList from "./BaselineList";
import GuessStep, { type Guess } from "./GuessStep";
import InsightCards from "./InsightCards";
import InvestmentForm, { type FormValues } from "./InvestmentForm";
import RaceChart from "./RaceChart";
import ResultBars from "./ResultBars";
import VerdictCard from "./VerdictCard";

// Short URL keys keep shared links readable; the URL *is* the input, so links reproduce results.
const urlParsers = {
  m: parseAsStringLiteral(["us", "ca"] as const),
  a: parseAsStringLiteral(["house", "stocks", "gold", "other"] as const),
  b: parseAsString, // buy month, YYYY-MM
  e: parseAsString, // end month, YYYY-MM
  p: parseAsFloat, // price paid
  v: parseAsFloat, // value now / sale price
  dp: parseAsFloat, // down payment %
  r: parseAsFloat, // mortgage rate %
  t: parseAsFloat, // mortgage term, years
  f: parseAsFloat, // one-time fees %
  h: parseAsFloat, // yearly upkeep %
  rent: parseAsFloat, // monthly rent
};

type Phase = "form" | "guess" | "reveal";

function costsFromUrl(q: { dp: number | null; r: number | null; t: number | null; f: number | null; h: number | null; rent: number | null }) {
  const costs: HoldingCosts = {};
  if (q.dp !== null) costs.downPaymentPct = q.dp;
  if (q.r !== null) costs.mortgageRatePct = q.r;
  if (q.t !== null) costs.mortgageYears = q.t;
  if (q.f !== null) costs.upfrontFeesPct = q.f;
  if (q.h !== null) costs.annualHoldingCostPct = q.h;
  if (q.rent !== null) costs.monthlyRentIncome = q.rent;
  return Object.keys(costs).length > 0 ? costs : undefined;
}

export default function Calculator() {
  const [query, setQuery] = useQueryStates(urlParsers, { history: "replace" });
  const [phase, setPhase] = useState<Phase>("form");
  const [guess, setGuess] = useState<Guess>(null);

  const values: FormValues | null =
    query.m && query.a && query.b && query.e && query.p && query.v
      ? {
          market: query.m,
          asset: query.a,
          buyMonth: query.b,
          endMonth: query.e,
          price: query.p,
          currentValue: query.v,
          costs: costsFromUrl(query),
        }
      : null;

  const result = useMemo(() => {
    if (!values || phase === "form") return null;
    const investment = {
      buyMonth: values.buyMonth,
      endMonth: values.endMonth,
      price: values.price,
      currentValue: values.currentValue,
      costs: values.costs,
    };
    const input = { market: values.market, asset: values.asset, investment, series: allSeries };
    const analysis = analyzeInvestment(input);
    return { analysis, timeline: buildTimeline(input), verdict: verdictFor(analysis) };
    // `values` is rebuilt from `query` each render; depend on the query itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, phase]);

  function handleSubmit(next: FormValues) {
    const c = next.costs ?? {};
    setQuery({
      m: next.market,
      a: next.asset,
      b: next.buyMonth,
      e: next.endMonth,
      p: next.price,
      v: next.currentValue,
      dp: c.downPaymentPct ?? null,
      r: c.mortgageRatePct ?? null,
      t: c.mortgageYears ?? null,
      f: c.upfrontFeesPct ?? null,
      h: c.annualHoldingCostPct ?? null,
      rent: c.monthlyRentIncome ?? null,
    });
    setGuess(null);
    setPhase("guess");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  if (phase === "form" || !values || !result) {
    return (
      <>
        <section className="space-y-3">
          <p className="font-meme text-sm uppercase tracking-widest text-you-side">{en.hero.kicker}</p>
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{en.hero.title}</h1>
          <p className="text-base leading-relaxed text-muted">{en.hero.body}</p>
        </section>
        <InvestmentForm initial={values ?? {}} onSubmit={handleSubmit} />
      </>
    );
  }

  const { analysis, timeline, verdict } = result;
  const def = markets[values.market];
  const { baselines } = selectBaselines(values.market, values.asset);
  // The guess question names the most popular mainstream option (the one right after the safe pick).
  const rival = baselines[1] ?? baselines[0];
  const rivalPhrase = baselineNames[rival.id]?.phrase ?? rival.id;

  if (phase === "guess") {
    return (
      <GuessStep
        rival={rivalPhrase}
        onGuess={(g) => {
          setGuess(g);
          setPhase("reveal");
        }}
      />
    );
  }

  // 1 unit of money at purchase, restated in end-month prices, minus 1 = how much prices rose.
  const priceRatio = toBaseMonthMoney(1, values.buyMonth, values.endMonth, allSeries[def.cpiSeriesId]);
  const pricesRosePct = priceRatio === null ? null : (priceRatio - 1) * 100;

  const beatInflation = (analysis.real.gainPct ?? 0) > 0;
  const rivalResult = analysis.baselines.find((b) => b.id === rival.id);
  const beatRival = rivalResult?.outcome === "win" || rivalResult?.outcome === "tie";
  const guessLine =
    guess === null
      ? null
      : guess === "yes"
        ? beatInflation && beatRival
          ? en.guess.results.right
          : beatInflation
            ? en.guess.results.half
            : en.guess.results.wrong
        : beatInflation && beatRival
          ? en.guess.results.humble
          : en.guess.results.right;

  const bars = [
    { id: "user", label: en.race.you, value: analysis.nominal.endValue, shade: shadeFor("user") },
    ...analysis.baselines
      .filter((b) => b.endValue !== null)
      .map((b) => ({
        id: b.id,
        label: baselineNames[b.id]?.short ?? b.id,
        value: b.endValue as number,
        shade: shadeFor(b.id),
      })),
  ];

  return (
    <div className="space-y-6">
      <RaceChart
        points={timeline.points}
        baselineIds={baselines.map((b) => b.id)}
        buyMonth={values.buyMonth}
        cpi={allSeries[def.cpiSeriesId]}
        currency={def.currency}
      />
      <VerdictCard analysis={analysis} verdict={verdict} currency={def.currency} guessLine={guessLine} />
      <ResultBars items={bars} currency={def.currency} />
      <BaselineList baselines={analysis.baselines} national={analysis.national} currency={def.currency} />
      <InsightCards
        analysis={analysis}
        buyMonth={values.buyMonth}
        currency={def.currency}
        costs={values.costs}
        hasIndexBaseline={baselines.some((b) => b.assetClass === "stocks" || b.assetClass === "foreign-stocks")}
        pricesRosePct={pricesRosePct}
      />
      <button
        type="button"
        onClick={() => setPhase("form")}
        className="h-12 w-full rounded-2xl border-2 border-ink bg-card font-semibold"
      >
        {en.again}
      </button>
    </div>
  );
}
