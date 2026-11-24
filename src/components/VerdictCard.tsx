"use client";

import { motion } from "motion/react";
import { baselineNames, en } from "@/copy/en";
import CountUp from "./CountUp";
import type { Analysis } from "@/lib/engine/analyze";
import type { Currency } from "@/lib/engine/types";
import { formatMoney, formatPct } from "@/lib/format";
import type { Verdict } from "@/lib/verdict";

interface Props {
  analysis: Analysis;
  verdict: Verdict;
  currency: Currency;
  guessLine: string | null;
}

export default function VerdictCard({ analysis, verdict, currency, guessLine }: Props) {
  const worst = analysis.baselines.find((b) => b.id === verdict.worstBaselineId);
  const line =
    verdict.tier === "rich-ish" && worst
      ? en.verdict.lines["rich-ish"](
          baselineNames[worst.id]?.short ?? worst.id,
          formatMoney(Math.abs(worst.difference ?? 0), currency),
        )
      : en.verdict.lines[verdict.tier]("", "");
  const good = verdict.tier === "actually-rich" || verdict.tier === "rich-ish";

  return (
    <section
      aria-live="polite"
      className="relative overflow-hidden rounded-3xl border-[3px] border-ink bg-meme p-5 shadow-[6px_6px_0_var(--color-ink)] sm:p-6"
    >
      {/* The stamp "slams" onto the card a beat after it appears. */}
      <motion.p
        initial={{ scale: 3, opacity: 0, rotate: -25 }}
        whileInView={{ scale: 1, opacity: 1, rotate: 12 }}
        viewport={{ once: true }}
        transition={{ type: "spring", stiffness: 520, damping: 17, delay: 0.45 }}
        className={`absolute right-3 top-4 rounded-full border-4 px-3 py-1 font-meme text-sm uppercase tracking-wide ${
          good ? "border-win text-win" : "border-lose text-lose"
        } bg-white/70`}
      >
        {en.verdict.stamps[verdict.tier]}
      </motion.p>

      <h2 className="max-w-[70%] font-meme text-4xl uppercase leading-none sm:text-5xl">
        {en.verdict.titles[verdict.tier]}
      </h2>
      <p className="mt-3 text-base font-semibold leading-snug">{line}</p>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <p className="text-xs font-semibold text-muted">{en.verdict.realGain}</p>
          <p className="tabular mt-1 text-3xl font-bold leading-none">
            {analysis.real.gainPct === null ? "—" : <CountUp value={analysis.real.gainPct} />}
          </p>
          {analysis.real.annualizedPct !== null && (
            <p className="tabular mt-1 text-xs text-muted">
              {formatPct(analysis.real.annualizedPct, 1)} {en.verdict.perYear}
            </p>
          )}
        </div>
        <div className="rounded-2xl border-2 border-ink bg-white p-3">
          <p className="text-xs font-semibold text-muted">{en.verdict.paperGain}</p>
          <p className="tabular mt-1 text-3xl font-bold leading-none text-muted line-through decoration-2">
            {formatPct(analysis.nominal.gainPct)}
          </p>
          {analysis.nominal.annualizedPct !== null && (
            <p className="tabular mt-1 text-xs text-muted">
              {formatPct(analysis.nominal.annualizedPct, 1)} {en.verdict.perYear}
            </p>
          )}
        </div>
      </div>

      <div className="mt-5">
        <p className="text-sm font-bold">{en.verdict.score(verdict.beaten, verdict.total)}</p>
        <div className="mt-1.5 flex gap-1" aria-hidden="true">
          {Array.from({ length: verdict.total }, (_, i) => (
            <span key={i} className={`h-4 flex-1 border-2 border-ink ${i < verdict.beaten ? "bg-win" : "bg-white"}`} />
          ))}
        </div>
      </div>

      {guessLine && <p className="mt-4 text-sm font-semibold">{guessLine}</p>}
    </section>
  );
}
