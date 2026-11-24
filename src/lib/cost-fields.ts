import type { AssetClass } from "@/data/markets";
import type { HoldingCosts } from "@/lib/engine/cashflows";

/**
 * Which optional costs make sense for each asset. The engine treats them the same way
 * (one-time fee, yearly cost, income taken out), only the wording differs per asset;
 * a mortgage only exists for a home.
 */
export const costFieldsByAsset: Record<AssetClass, (keyof HoldingCosts)[]> = {
  house: ["downPaymentPct", "mortgageRatePct", "mortgageYears", "upfrontFeesPct", "annualHoldingCostPct", "monthlyRentIncome"],
  stocks: ["upfrontFeesPct", "annualHoldingCostPct", "monthlyRentIncome"],
  gold: ["upfrontFeesPct", "annualHoldingCostPct"],
  other: ["upfrontFeesPct", "annualHoldingCostPct", "monthlyRentIncome"],
};

/** Drop costs that don't apply to the asset (e.g. a mortgage on stocks); undefined if none are left. */
export function pickCosts(asset: AssetClass, costs: HoldingCosts | undefined): HoldingCosts | undefined {
  if (!costs) return undefined;
  const picked: HoldingCosts = {};
  for (const key of costFieldsByAsset[asset]) {
    if (costs[key] !== undefined) picked[key] = costs[key];
  }
  return Object.keys(picked).length > 0 ? picked : undefined;
}
