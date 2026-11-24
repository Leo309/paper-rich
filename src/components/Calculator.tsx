"use client";

import { useQueryStates } from "nuqs";
import { useMemo, useState } from "react";
import { baselineNames, en } from "@/copy/en";
import { markets, selectBaselines } from "@/data/markets";
import { track } from "@/lib/analytics";
import { shadeFor } from "@/lib/colors";
import { allSeries } from "@/lib/data";
import { analyzeInvestment } from "@/lib/engine/analyze";
import { toBaseMonthMoney } from "@/lib/engine/real";
import { buildTimeline } from "@/lib/engine/timeline";
import { buildShareSummary } from "@/lib/share-summary";
import { urlParsers, urlStateFor, valuesFromUrl, type InvestmentValues } from "@/lib/url-state";
import { verdictFor } from "@/lib/verdict";
import BaselineList from "./BaselineList";
import GuessStep, { type Guess } from "./GuessStep";
import InsightCards from "./InsightCards";
import InvestmentForm from "./InvestmentForm";
import RaceChart from "./RaceChart";
import ResultBars from "./ResultBars";
import SharePanel from "./SharePanel";
import VerdictCard from "./VerdictCard";

type Phase = "form" | "guess" | "reveal";

export default function Calculator() {
  const [query, setQuery] = useQueryStates(urlParsers, { history: "replace" });
  const [phase, setPhase] = useState<Phase>("form");
  const [guess, setGuess] = useState<Guess>(null);

  const values = useMemo(() => valuesFromUrl(query), [query]);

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
  }, [values, phase]);

  function handleSubmit(next: InvestmentValues) {
    setQuery({ ...urlStateFor(next), amt: null });
    setGuess(null);
    setPhase("guess");
    track("calculator_submit", { market: next.market, asset: next.asset, has_costs: Boolean(next.costs) });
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
          track("guess", { answer: g ?? "skip" });
          track("result_view", { market: values.market, asset: values.asset, tier: verdict.tier });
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

  const summary = buildShareSummary({
    asset: values.asset,
    buyMonth: values.buyMonth,
    currency: def.currency,
    analysis,
    showAmounts: false,
  });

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
      {/* Share right after the verdict: that's when the reaction is strongest. */}
      <SharePanel values={values} headline={`${summary.subject}: ${summary.title} ${summary.line}`} />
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
