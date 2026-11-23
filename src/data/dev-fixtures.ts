import type { Currency, Series } from "@/lib/engine/types";

// DEV ONLY — smooth synthetic series so the UI can be built before the real data
// pipeline lands. Shapes are made up; never ship these numbers.
function synth(id: string, currency: Currency | null, start: number, annualRate: number, wobble: number): Series {
  const values: Record<string, number> = {};
  for (let year = 1990; year <= 2025; year++) {
    for (let mon = 1; mon <= 12; mon++) {
      const k = (year - 1990) * 12 + (mon - 1);
      const trend = start * Math.pow(1 + annualRate, k / 12);
      const wave = 1 + wobble * Math.sin(k / 9) * Math.sin(k / 31);
      values[`${year}-${String(mon).padStart(2, "0")}`] = trend * wave;
    }
  }
  return { id, frequency: "monthly", currency, values };
}

export const devSeries: Record<string, Series> = {
  "us/cpi": synth("us/cpi", null, 100, 0.026, 0),
  "us/tbill-3m": synth("us/tbill-3m", "USD", 1, 0.026, 0),
  "us/sp500-tr": synth("us/sp500-tr", "USD", 100, 0.1, 0.18),
  "us/case-shiller": synth("us/case-shiller", "USD", 100, 0.043, 0.06),
  "us/gold-usd": synth("us/gold-usd", "USD", 380, 0.055, 0.12),
  "ca/cpi": synth("ca/cpi", null, 100, 0.022, 0),
  "ca/gic-1y": synth("ca/gic-1y", "CAD", 1, 0.028, 0),
  "ca/tsx-tr": synth("ca/tsx-tr", "CAD", 100, 0.075, 0.14),
  "ca/house": synth("ca/house", "CAD", 100, 0.055, 0.05),
  "fx/cad-per-usd": synth("fx/cad-per-usd", "CAD", 1.3, 0, 0.08),
};
