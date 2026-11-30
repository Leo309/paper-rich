import type { Currency, MonthKey } from "@/lib/engine/types";

/**
 * "$1,234,567" — or "$1.2M" when `compact`, for tight spots like chart labels.
 * Formatted with en-US on purpose so CAD shows as "CA$" and never looks like US dollars.
 */
export function formatMoney(value: number, currency: Currency, compact = false): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    notation: compact ? "compact" : "standard",
    maximumFractionDigits: compact ? 1 : 0,
  }).format(value);
}

/** "+29%" / "-4.1%": always signed, because the sign is the whole story here. */
export function formatPct(value: number, digits = 0): string {
  const sign = value > 0 ? "+" : value < 0 ? "−" : "";
  return `${sign}${Math.abs(value).toFixed(digits)}%`;
}

export function formatMonth(month: MonthKey): string {
  const [year, mon] = month.split("-").map(Number);
  return new Date(Date.UTC(year, mon - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Live formatting for a money field typed on a phone's number pad: "350000" -> "350,000".
 * Anything that isn't plain digits (e.g. "400k" typed on a keyboard) is left as typed.
 */
export function formatAmountInput(raw: string): string {
  const digits = raw.replace(/,/g, "");
  const match = /^(\d+)(\.\d*)?$/.exec(digits);
  if (!match) return raw;
  const whole = match[1].replace(/^0+(?=\d)/, "");
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (match[2] ?? "");
}

/** Parse what people type for money: "1,200,000", "$350000", "400k", "1.2M". */
export function parseAmount(input: string): number | null {
  const cleaned = input.trim().replace(/[$,\s]/g, "").toLowerCase();
  const match = /^(\d+(?:\.\d+)?)([km]?)$/.exec(cleaned);
  if (!match) return null;
  const multiplier = match[2] === "k" ? 1_000 : match[2] === "m" ? 1_000_000 : 1;
  return Number(match[1]) * multiplier;
}

/** "Q3 2026" for a quarterly series' month key (quarters are keyed by their first month), else "Sep 2026". */
export function formatPeriod(month: MonthKey, frequency: "monthly" | "quarterly"): string {
  if (frequency === "monthly") return formatMonth(month);
  const [year, mon] = month.split("-").map(Number);
  return `Q${Math.floor((mon - 1) / 3) + 1} ${year}`;
}
