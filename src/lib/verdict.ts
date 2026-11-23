import type { Analysis } from "@/lib/engine/analyze";

export type Tier = "actually-rich" | "rich-ish" | "paper-rich" | "not-even-paper";

export interface Verdict {
  tier: Tier;
  /** How many opponents the user beat: inflation counts as one, plus each baseline with data. */
  beaten: number;
  total: number;
  /** The baseline the user lost to by the most money, if any. */
  worstBaselineId: string | null;
}

export function verdictFor(analysis: Analysis): Verdict {
  const scored = analysis.baselines.filter((b) => b.outcome !== "insufficient");
  const beatInflation = (analysis.real.gainPct ?? 0) > 0;
  const wins = scored.filter((b) => b.outcome === "win" || b.outcome === "tie").length;
  const losses = scored.filter((b) => b.outcome === "lose");
  const worst = losses.reduce<(typeof losses)[number] | null>(
    (min, b) => (min === null || (b.difference ?? 0) < (min.difference ?? 0) ? b : min),
    null,
  );

  let tier: Tier;
  if (analysis.nominal.gainPct <= 0) tier = "not-even-paper";
  else if (!beatInflation) tier = "paper-rich";
  else if (losses.length === 0) tier = "actually-rich";
  else tier = "rich-ish";

  return {
    tier,
    beaten: wins + (beatInflation ? 1 : 0),
    total: scored.length + 1,
    worstBaselineId: worst?.id ?? null,
  };
}

export type CommentKey = "start" | "end" | "overtaken" | "belowInflation" | "leading" | "chasing";

interface CommentInput {
  index: number;
  total: number;
  user: number;
  inflation: number | null;
  /** "user" or a baseline id: whoever is highest at this point. */
  leaderId: string;
  prevLeaderId: string;
}

/** Which running commentary line to show at a point of the race chart. */
export function commentFor({ index, total, user, inflation, leaderId, prevLeaderId }: CommentInput): CommentKey {
  if (index === 0) return "start";
  if (index === total - 1) return "end";
  if (leaderId !== "user" && prevLeaderId === "user") return "overtaken";
  if (inflation !== null && user < inflation) return "belowInflation";
  return leaderId === "user" ? "leading" : "chasing";
}
