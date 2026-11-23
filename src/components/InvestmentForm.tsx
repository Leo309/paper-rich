"use client";

import { useId, useState, type FormEvent } from "react";
import { en } from "@/copy/en";
import type { AssetClass, Market } from "@/data/markets";
import type { HoldingCosts } from "@/lib/engine/cashflows";
import { monthsBetween } from "@/lib/engine/months";
import type { MonthKey } from "@/lib/engine/types";
import { dataRange } from "@/lib/data";
import { formatMonth, parseAmount } from "@/lib/format";

export interface FormValues {
  market: Market;
  asset: AssetClass;
  buyMonth: MonthKey;
  endMonth: MonthKey;
  price: number;
  currentValue: number;
  costs?: HoldingCosts;
}

interface Props {
  initial: Partial<FormValues>;
  onSubmit: (values: FormValues) => void;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MARKETS: Market[] = ["us", "ca"];
const ASSETS: AssetClass[] = ["house", "stocks", "gold", "other"];
const CURRENCY_SIGN: Record<Market, string> = { us: "US$", ca: "C$" };

const inputClass =
  "h-12 w-full rounded-xl border-2 border-line bg-surface px-3 text-base text-ink placeholder:text-muted/70 focus:border-ink";
const labelClass = "mb-1.5 block text-sm font-semibold text-ink";

// Draft fields are kept as strings so people can type freely; we parse on submit.
function costString(value: number | undefined) {
  return value === undefined ? "" : String(value);
}

export default function InvestmentForm({ initial, onSubmit }: Props) {
  const formId = useId();
  const [market, setMarket] = useState<Market>(initial.market ?? "us");
  const range = dataRange(market);
  const [asset, setAsset] = useState<AssetClass>(initial.asset ?? "house");
  const [buyYear, setBuyYear] = useState(initial.buyMonth?.slice(0, 4) ?? "2010");
  const [buyMon, setBuyMon] = useState(initial.buyMonth?.slice(5, 7) ?? "01");
  const [paid, setPaid] = useState(initial.price ? String(initial.price) : "");
  const [worth, setWorth] = useState(initial.currentValue ? String(initial.currentValue) : "");
  const wasSold = initial.endMonth !== undefined && initial.endMonth !== range.last;
  const [sold, setSold] = useState(wasSold);
  const [soldYear, setSoldYear] = useState(initial.endMonth?.slice(0, 4) ?? range.last.slice(0, 4));
  const [soldMon, setSoldMon] = useState(initial.endMonth?.slice(5, 7) ?? range.last.slice(5, 7));
  const [costs, setCosts] = useState({
    downPaymentPct: costString(initial.costs?.downPaymentPct),
    mortgageRatePct: costString(initial.costs?.mortgageRatePct),
    mortgageYears: costString(initial.costs?.mortgageYears),
    upfrontFeesPct: costString(initial.costs?.upfrontFeesPct),
    annualHoldingCostPct: costString(initial.costs?.annualHoldingCostPct),
    monthlyRentIncome: costString(initial.costs?.monthlyRentIncome),
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const firstYear = Number(range.first.slice(0, 4));
  const lastYear = Number(range.last.slice(0, 4));
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => String(lastYear - i));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    const buyMonth = `${buyYear}-${buyMon}`;
    const endMonth = sold ? `${soldYear}-${soldMon}` : range.last;
    const price = parseAmount(paid);
    const currentValue = parseAmount(worth);

    if (!price || price <= 0) found.paid = en.form.errors.paid;
    if (!currentValue || currentValue <= 0) found.worth = en.form.errors.worth;
    if (monthsBetween(buyMonth, endMonth) <= 0) found.when = en.form.errors.order;
    if (buyMonth < range.first || endMonth > range.last) {
      found.when = en.form.errors.range(formatMonth(range.first), formatMonth(range.last));
    }

    // Optional costs: blank means "not used".
    const parsed: HoldingCosts = {};
    const percentKeys = ["downPaymentPct", "upfrontFeesPct", "annualHoldingCostPct", "mortgageRatePct"] as const;
    for (const key of percentKeys) {
      if (costs[key] === "") continue;
      const value = Number(costs[key]);
      if (!Number.isFinite(value) || value < 0 || value > 100) found.costs = en.form.errors.percent;
      else parsed[key] = value;
    }
    if (costs.mortgageYears !== "") {
      const years = Math.round(Number(costs.mortgageYears));
      if (!Number.isFinite(years) || years < 1 || years > 50) found.costs = en.form.errors.term;
      else parsed.mortgageYears = years;
    }
    if (costs.monthlyRentIncome !== "") parsed.monthlyRentIncome = parseAmount(costs.monthlyRentIncome) ?? 0;

    setErrors(found);
    if (Object.keys(found).length > 0 || !price || !currentValue) return;
    onSubmit({
      market,
      asset,
      buyMonth,
      endMonth,
      price,
      currentValue,
      costs: Object.keys(parsed).length > 0 ? parsed : undefined,
    });
  }

  const errorFor = (key: string) =>
    errors[key] ? (
      <p id={`${formId}-${key}-error`} className="mt-1.5 text-sm font-medium text-lose">
        {errors[key]}
      </p>
    ) : null;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="space-y-5 rounded-3xl bg-card p-5 shadow-[0_8px_0_var(--color-line)] sm:p-6"
    >
      <fieldset>
        <legend className={labelClass}>{en.form.market}</legend>
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-chip p-1">
          {MARKETS.map((m) => (
            <label
              key={m}
              className="flex h-11 cursor-pointer items-center justify-center rounded-xl text-sm font-semibold has-[:checked]:bg-ink has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-you"
            >
              <input
                type="radio"
                name="market"
                value={m}
                checked={market === m}
                onChange={() => setMarket(m)}
                className="sr-only"
              />
              {en.form.markets[m]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className={labelClass}>{en.form.asset}</legend>
        <div className="grid grid-cols-2 gap-2">
          {ASSETS.map((a) => (
            <label
              key={a}
              className="flex h-12 cursor-pointer items-center justify-center rounded-xl border-2 border-line bg-surface text-sm font-semibold transition-transform active:translate-y-0.5 has-[:checked]:border-ink has-[:checked]:bg-meme has-[:checked]:shadow-[0_4px_0_var(--color-ink)] has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-you"
            >
              <input
                type="radio"
                name="asset"
                value={a}
                checked={asset === a}
                onChange={() => setAsset(a)}
                className="sr-only"
              />
              {en.form.assets[a]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset aria-describedby={errors.when ? `${formId}-when-error` : undefined}>
        <legend className={labelClass}>{en.form.bought}</legend>
        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className="sr-only">{en.form.month}</span>
            <select className={inputClass} value={buyMon} onChange={(e) => setBuyMon(e.target.value)}>
              {MONTHS.map((name, i) => (
                <option key={name} value={String(i + 1).padStart(2, "0")}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">{en.form.year}</span>
            <select className={inputClass} value={buyYear} onChange={(e) => setBuyYear(e.target.value)}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
        {errorFor("when")}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${formId}-paid`} className={labelClass}>
            {en.form.paid}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
              {CURRENCY_SIGN[market]}
            </span>
            <input
              id={`${formId}-paid`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="350k"
              value={paid}
              onChange={(e) => setPaid(e.target.value)}
              aria-invalid={Boolean(errors.paid)}
              aria-describedby={errors.paid ? `${formId}-paid-error` : `${formId}-hint`}
              className={`${inputClass} pl-12 tabular`}
            />
          </div>
          {errorFor("paid")}
        </div>
        <div>
          <label htmlFor={`${formId}-worth`} className={labelClass}>
            {sold ? en.form.worthSold : en.form.worth}
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">
              {CURRENCY_SIGN[market]}
            </span>
            <input
              id={`${formId}-worth`}
              inputMode="decimal"
              autoComplete="off"
              placeholder="700k"
              value={worth}
              onChange={(e) => setWorth(e.target.value)}
              aria-invalid={Boolean(errors.worth)}
              aria-describedby={errors.worth ? `${formId}-worth-error` : `${formId}-hint`}
              className={`${inputClass} pl-12 tabular`}
            />
          </div>
          {errorFor("worth")}
        </div>
        <p id={`${formId}-hint`} className="-mt-2 text-xs text-muted sm:col-span-2">
          {en.form.amountHint}
        </p>
      </div>

      <details className="group rounded-2xl border-2 border-dashed border-line p-4 open:border-solid open:bg-surface">
        <summary className="cursor-pointer list-none text-sm font-semibold">
          <span className="mr-2 inline-block transition-transform group-open:rotate-90">▸</span>
          {en.form.extras}
          <span className="mt-1 block pl-5 text-xs font-normal text-muted">{en.form.extrasHint}</span>
        </summary>
        <div className="mt-4 space-y-4">
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={sold}
              onChange={(e) => setSold(e.target.checked)}
              className="size-5 accent-ink"
            />
            {en.form.sold}
          </label>
          {sold && (
            <div className="grid grid-cols-2 gap-2">
              <label>
                <span className={labelClass}>{en.form.soldIn}</span>
                <select className={inputClass} value={soldMon} onChange={(e) => setSoldMon(e.target.value)}>
                  {MONTHS.map((name, i) => (
                    <option key={name} value={String(i + 1).padStart(2, "0")}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className={`${labelClass} invisible`}>{en.form.year}</span>
                <select className={inputClass} value={soldYear} onChange={(e) => setSoldYear(e.target.value)}>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["downPaymentPct", en.form.downPayment, "20"],
                ["mortgageRatePct", en.form.rate, "5.5"],
                ["mortgageYears", en.form.term, "30"],
                ["upfrontFeesPct", en.form.fees, "3"],
                ["annualHoldingCostPct", en.form.upkeep, "1"],
                ["monthlyRentIncome", en.form.rent, "0"],
              ] as const
            ).map(([key, label, placeholder]) => (
              <label key={key} className="block">
                <span className="mb-1 block text-xs font-semibold text-muted">{label}</span>
                <input
                  inputMode="decimal"
                  placeholder={placeholder}
                  value={costs[key]}
                  onChange={(e) => setCosts((prev) => ({ ...prev, [key]: e.target.value }))}
                  className={`${inputClass} h-11 tabular`}
                />
              </label>
            ))}
          </div>
          {errorFor("costs")}
        </div>
      </details>

      <button
        type="submit"
        className="h-14 w-full rounded-2xl bg-ink font-meme text-xl uppercase tracking-wider text-meme shadow-[0_6px_0_#000] transition-transform active:translate-y-1 active:shadow-[0_2px_0_#000]"
      >
        {en.form.submit}
      </button>
    </form>
  );
}
