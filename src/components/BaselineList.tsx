import { baselineName, en } from "@/copy/en";
import type { BaselineResult } from "@/lib/engine/analyze";
import type { Currency } from "@/lib/engine/types";
import { formatMoney, formatPct } from "@/lib/format";

const outcomeStyle: Record<BaselineResult["outcome"], string> = {
  win: "bg-win-bg text-win",
  lose: "bg-lose-bg text-lose",
  tie: "bg-chip text-ink",
  insufficient: "bg-chip text-muted",
};

function Row({ result, currency }: { result: BaselineResult; currency: Currency }) {
  const name = baselineName(result.id).full;
  const label = en.list[result.outcome];
  return (
    <li className="flex items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-semibold leading-tight">{name}</p>
        <p className="tabular text-sm text-muted">
          {result.endValue === null ? "—" : formatMoney(result.endValue, currency)}
          {result.annualizedPct !== null && ` · ${formatPct(result.annualizedPct, 1)}/yr`}
        </p>
      </div>
      <span className={`shrink-0 rounded-full px-3 py-1 text-sm font-bold ${outcomeStyle[result.outcome]}`}>
        {label}
        {result.difference !== null && result.outcome !== "tie" && (
          <span className="tabular"> {formatMoney(Math.abs(result.difference), currency, true)}</span>
        )}
      </span>
    </li>
  );
}

export default function BaselineList({
  baselines,
  national,
  currency,
}: {
  baselines: BaselineResult[];
  national: BaselineResult | null;
  currency: Currency;
}) {
  return (
    <section className="rounded-3xl bg-card/85 p-4 shadow-[0_8px_0_var(--color-line)] sm:p-5">
      <h2 className="text-lg font-bold">{en.list.title}</h2>
      <ul className="divide-y divide-line">
        {baselines.map((b) => (
          <Row key={b.id} result={b} currency={currency} />
        ))}
      </ul>
      {national && (
        <>
          <h3 className="mt-3 text-sm font-semibold text-muted">
            {national.id.startsWith("us-metro-") ? en.list.local : en.list.national}
          </h3>
          <ul>
            <Row result={national} currency={currency} />
          </ul>
        </>
      )}
    </section>
  );
}
