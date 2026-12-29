import type { MarketPoint, Quotation } from "./api/types";

/** The rate the comparison engine ranks on: sell, then mid, then buy. */
export function comparableRate(q: Quotation): string | null {
  return q.sell_rate ?? q.mid_rate ?? q.buy_rate;
}

/**
 * Highest comparable rate among providers' current quotes, or null when none
 * has one. A reference feed (no institution, so institution_type is null) is
 * a mid-market figure no provider offers, so it never counts.
 */
export function bestRate(quotes: Quotation[]): { rate: string; quote: Quotation } | null {
  let best: { rate: string; quote: Quotation } | null = null;
  for (const q of quotes) {
    if (q.institution_type === null) continue;
    const r = comparableRate(q);
    if (r !== null && (best === null || Number(r) > Number(best.rate))) best = { rate: r, quote: q };
  }
  return best;
}

/**
 * Change of the daily average between the two most recent days, only
 * when both are consecutive "ok" days. Anything else is null: a gap day
 * must never be bridged into a movement that wasn't measured.
 */
export function dayOverDay(series: MarketPoint[]): { pct: string; from: MarketPoint; to: MarketPoint } | null {
  const n = series.length;
  if (n < 2) return null;
  const [prev, last] = [series[n - 2], series[n - 1]];
  if (prev.status !== "ok" || last.status !== "ok" || !prev.average || !last.average) return null;
  const dayMs = 86_400_000;
  if (Date.parse(last.date) - Date.parse(prev.date) !== dayMs) return null;
  const a = Number(prev.average);
  const b = Number(last.average);
  if (!(a > 0)) return null;
  return { pct: (((b - a) / a) * 100).toFixed(2), from: prev, to: last };
}

/** The latest day, when it has enough providers to publish. */
export function latestOkDay(series: MarketPoint[]): MarketPoint | null {
  const last = series[series.length - 1];
  return last && last.status === "ok" ? last : null;
}
