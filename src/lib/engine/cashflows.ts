import { addMonths, monthsBetween } from "./months";
import type { Contribution, MonthKey } from "./types";

/** Optional real-world costs. All off by default: the core input is buy price + current value. */
export interface HoldingCosts {
  /** Share of the price paid up front (%). Below 100 means the rest is a mortgage. */
  downPaymentPct?: number;
  mortgageRatePct?: number;
  mortgageYears?: number;
  /** One-time taxes and agent fees at purchase, as % of the price. */
  upfrontFeesPct?: number;
  /** Yearly maintenance / property fees as % of the purchase price. */
  annualHoldingCostPct?: number;
  /** Rent received each month (or rent saved by living there). */
  monthlyRentIncome?: number;
}

export interface InvestmentInput {
  buyMonth: MonthKey;
  endMonth: MonthKey;
  price: number;
  /** What it is worth (or sold for) at endMonth. */
  currentValue: number;
  costs?: HoldingCosts;
}

export interface Cashflows {
  /** Money the user put in (positive) or took out (negative), month by month. */
  contributions: Contribution[];
  /** What the user would walk away with at endMonth: value minus the loan still owed. */
  endValue: number;
}

/** Equal monthly installment (等额本息) for a fixed-rate loan. */
export function monthlyPayment(loan: number, annualRatePct: number, years: number): number {
  const months = years * 12;
  const r = annualRatePct / 100 / 12;
  if (r === 0) return loan / months;
  return (loan * r) / (1 - Math.pow(1 + r, -months));
}

function remainingBalance(loan: number, annualRatePct: number, payment: number, paidMonths: number): number {
  const r = annualRatePct / 100 / 12;
  const balance =
    r === 0
      ? loan - payment * paidMonths
      : loan * Math.pow(1 + r, paidMonths) - (payment * (Math.pow(1 + r, paidMonths) - 1)) / r;
  return Math.max(0, balance);
}

/**
 * Turn the user's investment into dated cash flows. Baselines replay exactly these
 * flows, so with a mortgage the baseline becomes a monthly savings plan — the
 * comparison stays fair either way.
 */
export function buildCashflows({ buyMonth, endMonth, price, currentValue, costs = {} }: InvestmentInput): Cashflows {
  const heldMonths = monthsBetween(buyMonth, endMonth);
  // endMonth === buyMonth is allowed: it values the position on the day of purchase.
  if (heldMonths < 0) throw new RangeError("endMonth must not be before buyMonth");

  const downPaymentPct = costs.downPaymentPct ?? 100;
  const ratePct = costs.mortgageRatePct ?? 0;
  const loanMonths = (costs.mortgageYears ?? 0) * 12;
  const loan = loanMonths > 0 ? (price * (100 - downPaymentPct)) / 100 : 0;
  const payment = loan > 0 ? monthlyPayment(loan, ratePct, loanMonths / 12) : 0;

  const upfront = price - loan + (price * (costs.upfrontFeesPct ?? 0)) / 100;
  const monthlyHolding = (price * (costs.annualHoldingCostPct ?? 0)) / 100 / 12;
  const monthlyRent = costs.monthlyRentIncome ?? 0;

  const contributions: Contribution[] = [];
  if (upfront !== 0) contributions.push({ month: buyMonth, amount: upfront });

  // First installment is due one month after buying; the end month itself is included.
  for (let k = 1; k <= heldMonths; k++) {
    const installment = k <= loanMonths ? payment : 0;
    const amount = installment + monthlyHolding - monthlyRent;
    if (amount !== 0) contributions.push({ month: addMonths(buyMonth, k), amount });
  }

  const paidMonths = Math.min(heldMonths, loanMonths);
  const owed = loan > 0 ? remainingBalance(loan, ratePct, payment, paidMonths) : 0;
  return { contributions, endValue: currentValue - owed };
}
