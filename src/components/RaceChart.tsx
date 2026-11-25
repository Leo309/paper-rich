"use client";

import { useInView } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { baselineNames, en } from "@/copy/en";
import { inflationColor, shadeFor } from "@/lib/colors";
import { toBaseMonthMoney } from "@/lib/engine/real";
import type { TimelinePoint } from "@/lib/engine/timeline";
import type { Currency, MonthKey, Series } from "@/lib/engine/types";
import { formatMoney } from "@/lib/format";
import { commentFor } from "@/lib/verdict";

interface Props {
  points: TimelinePoint[];
  /** Baselines to draw (the comparison set; the national average stays out to keep it readable). */
  baselineIds: string[];
  buyMonth: MonthKey;
  cpi: Series;
  currency: Currency;
}

interface Line {
  id: string;
  name: string;
  color: string;
  values: number[];
}

// SVG drawing area (the viewBox scales to the container width).
const W = 360;
const H = 240;
const PAD = { left: 8, right: 8, top: 12, bottom: 8 };

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function valueAt(values: number[], progress: number) {
  const i = Math.floor(progress);
  if (i >= values.length - 1) return values[values.length - 1];
  return values[i] + (values[i + 1] - values[i]) * (progress - i);
}

export default function RaceChart({ points, baselineIds, buyMonth, cpi, currency }: Props) {
  const n = points.length;
  const [mode, setMode] = useState<"paper" | "real">("paper");
  const [progress, setProgress] = useState(() => (prefersReducedMotion() ? n - 1 : 0));
  const [run, setRun] = useState(0);
  // The chart sits below the verdict, so the race waits until it scrolls into view.
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });

  // Play the race once per `run`: roughly a third of a second per year, 3–8 seconds total.
  useEffect(() => {
    if (!inView || prefersReducedMotion()) return;
    const duration = Math.min(8000, Math.max(3000, n * 350));
    let start: number | null = null;
    let frame = 0;
    const tick = (now: number) => {
      start ??= now;
      const fraction = Math.min(1, (now - start) / duration);
      setProgress(fraction * (n - 1));
      if (fraction < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [n, run, inView]);

  const lines = useMemo(() => {
    // "After inflation" restates every value in money of the purchase month.
    const adjust = (value: number, month: MonthKey) =>
      mode === "paper" ? value : (toBaseMonthMoney(value, month, buyMonth, cpi) ?? value);

    const result: Line[] = [];
    for (const id of baselineIds) {
      const raw = points.map((p) => p.baselines[id]);
      // A baseline without data for the whole period is listed as "not enough data" elsewhere.
      if (raw.some((v) => v === null)) continue;
      result.push({
        id,
        name: baselineNames[id]?.short ?? id,
        color: shadeFor(id).main,
        values: raw.map((v, i) => adjust(v as number, points[i].month)),
      });
    }
    result.push({
      id: "user",
      name: en.race.you,
      color: shadeFor("user").main,
      values: points.map((p) => adjust(p.user, p.month)),
    });
    return result;
  }, [points, baselineIds, buyMonth, cpi, mode]);

  const inflationLine = useMemo(() => {
    const raw = points.map((p) => p.inflation);
    if (raw.some((v) => v === null)) return null;
    return raw.map((v, i) =>
      mode === "paper" ? (v as number) : (toBaseMonthMoney(v as number, points[i].month, buyMonth, cpi) ?? 0),
    );
  }, [points, buyMonth, cpi, mode]);

  // Fixed scale over the whole race so lines don't jump around while drawing.
  const yMax = Math.max(...lines.flatMap((l) => l.values), ...(inflationLine ?? [0])) * 1.08;
  const x = (i: number) => PAD.left + (i / Math.max(1, n - 1)) * (W - PAD.left - PAD.right);
  const y = (v: number) => H - PAD.bottom - (Math.max(0, v) / yMax) * (H - PAD.top - PAD.bottom);

  const pathFor = (values: number[]) => {
    const whole = Math.floor(progress);
    let d = `M ${x(0).toFixed(1)} ${y(values[0]).toFixed(1)}`;
    for (let i = 1; i <= whole && i < n; i++) d += ` L ${x(i).toFixed(1)} ${y(values[i]).toFixed(1)}`;
    if (progress > whole) d += ` L ${x(progress).toFixed(1)} ${y(valueAt(values, progress)).toFixed(1)}`;
    return d;
  };

  // Who's in front right now, and who was one point ago: drives the running commentary.
  const index = Math.floor(progress);
  const leaderAt = (i: number) =>
    lines.reduce((best, l) => (l.values[i] > best.values[i] ? l : best), lines[0]).id;
  const userLine = lines.find((l) => l.id === "user") as Line;
  const leaderId = leaderAt(index);
  const commentKey = commentFor({
    index,
    total: n,
    user: userLine.values[index],
    inflation: inflationLine?.[index] ?? null,
    leaderId,
    prevLeaderId: index > 0 ? leaderAt(index - 1) : leaderId,
  });
  const leaderName = lines.find((l) => l.id === leaderId)?.name ?? "";
  const comment = en.race.comments[commentKey](leaderName);
  const done = progress >= n - 1;

  return (
    <section ref={ref} className="rounded-3xl bg-card/85 p-4 shadow-[0_8px_0_var(--color-line)] sm:p-5">
      <div className="flex items-end justify-between gap-3">
        <div className="tabular text-5xl font-bold leading-none tracking-tight sm:text-6xl">
          {points[Math.min(index, n - 1)].month.slice(0, 4)}
        </div>
        <p className="max-w-[60%] -rotate-1 border-2 border-ink bg-white px-3 py-2 text-sm font-semibold leading-snug shadow-[3px_3px_0_var(--color-ink)]">
          {comment}
        </p>
      </div>

      <div className="mt-4 flex justify-end">
        <div className="inline-flex rounded-full bg-chip p-1" role="group" aria-label="Show values">
          {(["paper", "real"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
              className="min-h-11 rounded-full px-4 text-sm font-semibold text-muted aria-pressed:bg-ink aria-pressed:text-white"
            >
              {m === "paper" ? en.race.paper : en.race.real}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label={comment}>
        {[0.25, 0.5, 0.75].map((f) => (
          <line key={f} x1={PAD.left} x2={W - PAD.right} y1={y(yMax * f)} y2={y(yMax * f)} stroke="#E3E8F3" />
        ))}
        {inflationLine && (
          // Red zone under the inflation line: anything in it lost buying power.
          <path
            d={`${pathFor(inflationLine)} L ${x(progress).toFixed(1)} ${H - PAD.bottom} L ${x(0)} ${H - PAD.bottom} Z`}
            fill={inflationColor}
            fillOpacity={0.12}
          />
        )}
        {lines.map((l) => (
          <g key={l.id}>
            <path
              d={pathFor(l.values)}
              fill="none"
              stroke={l.color}
              strokeWidth={l.id === "user" ? 4 : 3}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={x(progress)}
              cy={y(valueAt(l.values, progress))}
              r={l.id === "user" ? 6 : 4.5}
              fill={l.color}
              stroke="#fff"
              strokeWidth={2}
            />
          </g>
        ))}
        {inflationLine && (
          // Drawn last, on a white halo: the line often runs right along "You" or savings,
          // and underneath them it disappeared on phones.
          <g>
            <path
              d={pathFor(inflationLine)}
              fill="none"
              stroke="#fff"
              strokeWidth={5}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              strokeOpacity={0.85}
            />
            <path
              d={pathFor(inflationLine)}
              fill="none"
              stroke={inflationColor}
              strokeWidth={3}
              strokeDasharray="8 6"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
            <circle
              cx={x(progress)}
              cy={y(valueAt(inflationLine, progress))}
              r={4}
              fill={inflationColor}
              stroke="#fff"
              strokeWidth={1.5}
            />
            {/* Only label the zone when it is tall enough to hold the text. */}
            {H - PAD.bottom - y(inflationLine[0]) >= 16 && (
              <text x={PAD.left + 5} y={H - PAD.bottom - 5} fill={inflationColor} fontSize={11} fontWeight={700}>
                {en.race.inflationZone}
              </text>
            )}
          </g>
        )}
      </svg>

      <ul className="mt-3 space-y-1.5 text-sm">
        {/* Sorted by current value so the legend reads like a live leaderboard. */}
        {[...lines]
          .sort((a, b) => valueAt(b.values, progress) - valueAt(a.values, progress))
          .map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span className="size-2.5 rounded-sm" style={{ background: l.color }} aria-hidden="true" />
              <span className={l.id === "user" ? "font-bold" : undefined}>{l.name}</span>
            </span>
            <span className="tabular font-semibold">{formatMoney(valueAt(l.values, progress), currency, true)}</span>
          </li>
        ))}
        {inflationLine && (
          <li className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2">
              <span
                className="h-2.5 w-4 rounded-sm border-t-[3px] border-dashed"
                style={{ borderColor: inflationColor, background: "rgb(200 30 54 / 0.12)" }}
                aria-hidden="true"
              />
              <span className="font-semibold" style={{ color: inflationColor }}>
                {en.race.inflation}
              </span>
            </span>
            <span className="tabular font-semibold">
              {formatMoney(valueAt(inflationLine, progress), currency, true)}
            </span>
          </li>
        )}
      </ul>

      <div className="mt-3 flex items-center justify-between gap-3">
        <p className="text-xs text-muted">{en.race.youNote}</p>
        {done && (
          <button
            type="button"
            onClick={() => {
              setProgress(0);
              setRun((r) => r + 1);
            }}
            className="min-h-11 shrink-0 rounded-xl border-2 border-ink px-4 text-sm font-semibold"
          >
            {en.race.replay}
          </button>
        )}
      </div>
    </section>
  );
}
