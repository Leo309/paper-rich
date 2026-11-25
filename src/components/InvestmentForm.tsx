"use client";

import { AnimatePresence, motion } from "motion/react";
import { useId, useState, type FormEvent } from "react";
import { baselineName, en } from "@/copy/en";
import { appliesCity, selectBaselines, type AssetClass, type Market } from "@/data/markets";
import { inflationColor, shadeFor } from "@/lib/colors";
import { costFieldsByAsset } from "@/lib/cost-fields";
import { dataRange } from "@/lib/data";
import type { HoldingCosts } from "@/lib/engine/cashflows";
import { monthsBetween } from "@/lib/engine/months";
import { formatAmountInput, formatMonth, parseAmount } from "@/lib/format";
import { US_METROS } from "@/data/us-metros";
import { seriesFor } from "@/lib/city-series";
import type { InvestmentValues } from "@/lib/url-state";

export type FormValues = InvestmentValues;

interface Props {
  initial: Partial<FormValues>;
  onSubmit: (values: FormValues) => void;
  /** The picked city's prices could not be downloaded (shown as an error). */
  loadFailed?: boolean;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTH_OPTIONS = MONTHS.map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label }));
const MARKETS: Market[] = ["us", "ca"];
const ASSETS: AssetClass[] = ["house", "stocks", "gold", "other"];
const CURRENCY_SIGN: Record<Market, string> = { us: "US$", ca: "C$" };

// Typical values as hints, so people know the scale each field expects.
const COST_PLACEHOLDERS: Record<AssetClass, Partial<Record<keyof HoldingCosts, string>>> = {
  house: { downPaymentPct: "20", mortgageRatePct: "5.5", mortgageYears: "30", upfrontFeesPct: "3", annualHoldingCostPct: "1", monthlyRentIncome: "0" },
  stocks: { upfrontFeesPct: "0", annualHoldingCostPct: "0.1", monthlyRentIncome: "0" },
  gold: { upfrontFeesPct: "4", annualHoldingCostPct: "0.5" },
  other: { upfrontFeesPct: "0", annualHoldingCostPct: "0", monthlyRentIncome: "0" },
};

const fieldClass =
  "h-11 w-full rounded-xl border border-white/80 bg-white/70 px-3 text-base text-ink placeholder:text-muted/60 focus:bg-white";

// Underlined "blank" styling shared by the inline dropdowns and amount fields.
const chipClass = (error: boolean) =>
  `relative inline-flex items-baseline gap-1 rounded-xl border-b-[3px] px-2 py-0.5 align-baseline leading-[1.2] transition-colors ${
    error ? "shake border-lose bg-lose-bg" : "border-you bg-white/70 hover:bg-white focus-within:bg-white"
  }`;

interface ChoiceOption {
  value: string;
  label: string;
  /** Shorter text for the blank itself, when the list entry is long. */
  short?: string;
  group?: string;
}

// The "where" blank for a home: each country's national average, plus every US city.
// Values are "us", "ca" or "us:<CBSA code>".
const PLACE_OPTIONS: ChoiceOption[] = [
  { value: "us", label: en.form.place.anywhere.us, short: en.form.marketPhrases.us, group: en.form.place.usCities },
  ...US_METROS.map((m) => ({ value: `us:${m.id}`, label: m.short, group: en.form.place.usCities })),
  { value: "ca", label: en.form.place.anywhere.ca, short: en.form.marketPhrases.ca, group: en.form.place.canada },
];

/** An inline dropdown that reads as part of the sentence; a real <select> sits invisibly on top. */
function ChoiceChip({
  label,
  value,
  options,
  onChange,
  error = false,
}: {
  label: string;
  value: string;
  options: ChoiceOption[];
  onChange: (value: string) => void;
  error?: boolean;
}) {
  const selected = options.find((o) => o.value === value);
  const current = selected?.short ?? selected?.label ?? value;
  // Consecutive options with the same `group` go into one <optgroup>, in order.
  const groups: { name?: string; options: ChoiceOption[] }[] = [];
  for (const o of options) {
    const last = groups.at(-1);
    if (last && last.name === o.group) last.options.push(o);
    else groups.push({ name: o.group, options: [o] });
  }
  const render = (list: ChoiceOption[]) =>
    list.map((o) => (
      <option key={o.value} value={o.value}>
        {o.label}
      </option>
    ));
  return (
    <span className={`${chipClass(error)} has-[:focus-visible]:outline has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-you`}>
      <span className="text-you-side">{current}</span>
      <svg viewBox="0 0 12 12" className="size-[0.45em] self-center text-you-side" aria-hidden="true">
        <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
      {/* Font size 16px+ keeps iOS from zooming in when the picker opens. */}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="absolute inset-0 cursor-pointer text-base opacity-0"
      >
        {groups.map((g) =>
          g.name ? (
            <optgroup key={g.name} label={g.name}>
              {render(g.options)}
            </optgroup>
          ) : (
            render(g.options)
          ),
        )}
      </select>
    </span>
  );
}

/** A money blank that grows with what you type. */
function AmountChip({
  label,
  sign,
  value,
  placeholder,
  onChange,
  error,
  describedBy,
}: {
  label: string;
  sign: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  error: boolean;
  describedBy?: string;
}) {
  return (
    <span className={chipClass(error)}>
      <span className="text-[0.55em] font-semibold text-muted">{sign}</span>
      <input
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={error}
        aria-describedby={describedBy}
        style={{ width: `${Math.max(placeholder.length, value.length) + 0.6}ch` }}
        className="tabular bg-transparent text-you-side placeholder:text-muted"
      />
    </span>
  );
}

// Draft fields are kept as strings so people can type freely; we parse on submit.
function costString(value: number | undefined) {
  return value === undefined ? "" : String(value);
}

export default function InvestmentForm({ initial, onSubmit, loadFailed = false }: Props) {
  const formId = useId();
  const [market, setMarket] = useState<Market>(initial.market ?? "us");
  const [asset, setAsset] = useState<AssetClass>(initial.asset ?? "house");
  const [pickedCity, setPickedCity] = useState<string | undefined>(initial.city);
  // A city is remembered while someone flips the asset around, but only counts for a US home.
  const city = appliesCity(market, asset, pickedCity) ? pickedCity : undefined;
  const range = dataRange(market, city);
  const [buyYear, setBuyYear] = useState(initial.buyMonth?.slice(0, 4) ?? "2010");
  const [buyMon, setBuyMon] = useState(initial.buyMonth?.slice(5, 7) ?? "01");
  const [paid, setPaid] = useState(initial.price ? formatAmountInput(String(initial.price)) : "");
  const [worth, setWorth] = useState(initial.currentValue ? formatAmountInput(String(initial.currentValue)) : "");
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
  const [fineTuneOpen, setFineTuneOpen] = useState(wasSold || Boolean(initial.costs));
  const [errors, setErrors] = useState<Record<string, string>>({});
  // Bumped on every submit so the "shake" animation replays on repeated mistakes.
  const [attempt, setAttempt] = useState(0);

  const firstYear = Number(range.first.slice(0, 4));
  const lastYear = Number(range.last.slice(0, 4));
  const yearOptions = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => {
    const year = String(lastYear - i);
    return { value: year, label: year };
  });
  const { baselines } = selectBaselines(market, asset, city);

  // "us", "ca" or "us:<CBSA code>". Start downloading a city's prices right away, so
  // they are usually in by the time "Judge it" is pressed.
  function choosePlace(value: string) {
    const [nextMarket, nextCity] = value.split(":") as [Market, string | undefined];
    setMarket(nextMarket);
    setPickedCity(nextCity);
    if (nextCity) seriesFor(nextCity).catch(() => {});
  }
  const rivals = [
    { id: "inflation", name: en.form.inflation, color: inflationColor },
    ...baselines.map((b) => ({ id: b.id, name: baselineName(b.id).short, color: shadeFor(b.id).main })),
  ];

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

    // Optional costs: blank means "not used". Only fields shown for this asset are read,
    // so a mortgage typed while "a home" was selected never leaks into a stock result.
    const shown = new Set(costFieldsByAsset[asset]);
    const filled = (key: keyof HoldingCosts) => shown.has(key) && costs[key] !== "";
    const parsed: HoldingCosts = {};
    const percentKeys = ["downPaymentPct", "upfrontFeesPct", "annualHoldingCostPct", "mortgageRatePct"] as const;
    for (const key of percentKeys) {
      if (!filled(key)) continue;
      const value = Number(costs[key]);
      if (!Number.isFinite(value) || value < 0 || value > 100) found.costs = en.form.errors.percent;
      else parsed[key] = value;
    }
    if (filled("mortgageYears")) {
      const years = Math.round(Number(costs.mortgageYears));
      if (!Number.isFinite(years) || years < 1 || years > 50) found.costs = en.form.errors.term;
      else parsed.mortgageYears = years;
    }
    if (filled("monthlyRentIncome")) parsed.monthlyRentIncome = parseAmount(costs.monthlyRentIncome) ?? 0;

    setErrors(found);
    setAttempt((a) => a + 1);
    if (found.costs) setFineTuneOpen(true);
    if (Object.keys(found).length > 0 || !price || !currentValue) return;
    onSubmit({
      market,
      asset,
      buyMonth,
      endMonth,
      price,
      currentValue,
      costs: Object.keys(parsed).length > 0 ? parsed : undefined,
      ...(city ? { city } : {}),
    });
  }

  const messages = [...Object.values(errors), ...(loadFailed ? [en.form.errors.cityLoad] : [])];
  const errorId = `${formId}-errors`;

  return (
    <form onSubmit={handleSubmit} noValidate className="glass rounded-[28px] p-5 sm:p-7">
      <p className="text-[clamp(1.4rem,5.2vw,2rem)] font-extrabold leading-[2.15] tracking-tight">
        {en.form.sentence.in}{" "}
        <ChoiceChip
          key={`year-${errors.when ? attempt : 0}`}
          label={en.form.aria.year}
          value={buyYear}
          options={yearOptions}
          onChange={setBuyYear}
          error={Boolean(errors.when)}
        />
        {en.form.sentence.bought}{" "}
        <ChoiceChip
          label={en.form.aria.asset}
          value={asset}
          options={ASSETS.map((a) => ({ value: a, label: en.form.assetPhrases[a] }))}
          onChange={(v) => setAsset(v as AssetClass)}
        />{" "}
        {en.form.sentence.inMarket}{" "}
        {asset === "house" ? (
          <ChoiceChip
            label={en.form.aria.place}
            value={city ? `${market}:${city}` : market}
            options={PLACE_OPTIONS}
            onChange={choosePlace}
          />
        ) : (
          <ChoiceChip
            label={en.form.aria.market}
            value={market}
            options={MARKETS.map((m) => ({ value: m, label: en.form.marketPhrases[m] }))}
            onChange={(v) => setMarket(v as Market)}
          />
        )}{" "}
        {en.form.sentence.for}{" "}
        <AmountChip
          key={`paid-${errors.paid ? attempt : 0}`}
          label={en.form.aria.paid}
          sign={CURRENCY_SIGN[market]}
          value={paid}
          placeholder="e.g. 350,000"
          onChange={(v) => setPaid(formatAmountInput(v))}
          error={Boolean(errors.paid)}
          describedBy={messages.length ? errorId : undefined}
        />
        {sold ? (
          <>
            {en.form.sentence.soldIn}{" "}
            <ChoiceChip
              label={en.form.aria.soldYear}
              value={soldYear}
              options={yearOptions}
              onChange={setSoldYear}
              error={Boolean(errors.when)}
            />{" "}
            {en.form.sentence.soldFor}{" "}
          </>
        ) : (
          <>{en.form.sentence.today} </>
        )}
        <AmountChip
          key={`worth-${errors.worth ? attempt : 0}`}
          label={sold ? en.form.worthSold : en.form.aria.worth}
          sign={CURRENCY_SIGN[market]}
          value={worth}
          placeholder="e.g. 700,000"
          onChange={(v) => setWorth(formatAmountInput(v))}
          error={Boolean(errors.worth)}
          describedBy={messages.length ? errorId : undefined}
        />
        {en.form.sentence.end}
      </p>
      <p className="mt-1 text-xs text-muted">
        {en.form.amountHint} · {en.form.dataThrough(formatMonth(range.last))}
      </p>

      <AnimatePresence>
        {messages.length > 0 && (
          <motion.ul
            id={errorId}
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-3 space-y-1 text-sm font-semibold text-lose"
          >
            {messages.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>

      <div className="mt-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">{en.form.racing}</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          <AnimatePresence mode="popLayout" initial={false}>
            {rivals.map((r) => (
              <motion.li
                key={r.id}
                layout
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6 }}
                transition={{ type: "spring", stiffness: 420, damping: 26 }}
                className="flex items-center gap-1.5 rounded-full border border-white/80 bg-white/70 px-3 py-1 text-sm font-semibold"
              >
                <span className="size-2.5 rounded-full" style={{ background: r.color }} aria-hidden="true" />
                {r.name}
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </div>

      <button
        type="button"
        aria-expanded={fineTuneOpen}
        aria-controls={`${formId}-fine`}
        onClick={() => setFineTuneOpen((open) => !open)}
        className="mt-4 flex min-h-11 items-center gap-2 text-sm font-semibold"
      >
        <svg viewBox="0 0 20 20" className="size-4" aria-hidden="true">
          <path d="M3 6h9M15 6h2M3 14h3M9 14h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="13.5" cy="6" r="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="7.5" cy="14" r="2" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
        {en.form.fineTune}
        <span className="font-normal text-muted">· {en.form.fineTuneHint}</span>
        <motion.span animate={{ rotate: fineTuneOpen ? 90 : 0 }} aria-hidden="true">
          ▸
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {fineTuneOpen && (
          <motion.div
            id={`${formId}-fine`}
            key="fine-tune"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-4 pb-1 pt-2">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-muted">{en.form.buyMonth}</span>
                  <select className={fieldClass} value={buyMon} onChange={(e) => setBuyMon(e.target.value)}>
                    {MONTH_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-end gap-3 pb-2 text-sm font-semibold">
                  <input
                    type="checkbox"
                    checked={sold}
                    onChange={(e) => setSold(e.target.checked)}
                    className="size-5 accent-ink"
                  />
                  {en.form.sold}
                </label>
                {sold && (
                  <label className="col-span-2 block sm:col-span-1">
                    <span className="mb-1 block text-xs font-semibold text-muted">{en.form.soldIn}</span>
                    <select className={fieldClass} value={soldMon} onChange={(e) => setSoldMon(e.target.value)}>
                      {MONTH_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div>
                <p className="text-sm font-semibold">{en.form.extras[asset]}</p>
                <p className="text-xs text-muted">{en.form.extrasHint[asset]}</p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {costFieldsByAsset[asset].map((key) => (
                    <label key={key} className="block">
                      <span className="mb-1 block text-xs font-semibold text-muted">{en.form.costLabels[asset][key]}</span>
                      <input
                        inputMode="decimal"
                        placeholder={COST_PLACEHOLDERS[asset][key]}
                        value={costs[key]}
                        onChange={(e) => {
                          // Money fields get thousands separators; percentages stay as typed.
                          const value = key === "monthlyRentIncome" ? formatAmountInput(e.target.value) : e.target.value;
                          setCosts((prev) => ({ ...prev, [key]: value }));
                        }}
                        className={`${fieldClass} tabular`}
                      />
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        type="submit"
        whileHover={{ y: -2 }}
        whileTap={{ y: 4, boxShadow: "0 2px 0 #000" }}
        className="group relative mt-5 flex h-16 w-full items-center justify-center gap-3 overflow-hidden rounded-2xl bg-ink font-meme text-2xl uppercase tracking-wider text-meme shadow-[0_6px_0_#000]"
      >
        {/* A light sweep across the button on hover. */}
        <span
          aria-hidden="true"
          className="absolute inset-y-0 -left-1/3 w-1/4 -skew-x-12 bg-white/15 transition-transform duration-700 group-hover:translate-x-[520%]"
        />
        {en.form.submit}
        <span aria-hidden="true">→</span>
      </motion.button>
    </form>
  );
}
