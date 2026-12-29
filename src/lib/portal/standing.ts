import { previewPayout, subtractDecimal } from "@/lib/format";

/** The amount rankings are worked out for: 1,000 of the base currency. */
export const RANK_AMOUNT = "1000";

type Priced = { sell_rate?: string | null; mid_rate?: string | null; buy_rate?: string | null; fixed_fee?: string | null; variable_fee_bps?: number | string | null };

/** The rate the comparison engine uses: sell, then mid, then buy. */
export const engineRate = (q: Priced) => q.sell_rate || q.mid_rate || q.buy_rate || null;

/** What a customer sending 1,000 would receive, exactly; null if the fees use it all up. */
export function payoutOn1000(q: Priced): string | null {
  const rate = engineRate(q);
  if (!rate) return null;
  return previewPayout(RANK_AMOUNT, q.fixed_fee || "0", String(q.variable_fee_bps ?? 0), rate);
}

/** a > b for plain decimal strings, exactly. */
export function isGreater(a: string, b: string): boolean {
  const d = subtractDecimal(a, b);
  return d !== null && !d.startsWith("-") && /[1-9]/.test(d);
}

/**
 * Where a payout would place among other providers' payouts: 1 + how many
 * pay strictly more, out of everyone (others plus this one).
 */
export function rankAmong(payout: string, others: (string | null)[]): { rank: number; of: number } {
  const valid = others.filter((p): p is string => p !== null);
  return { rank: 1 + valid.filter((p) => isGreater(p, payout)).length, of: valid.length + 1 };
}

/** 1st, 2nd, 3rd, 4th … 11th, 12th, 13th, 21st. */
export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}

/** (a − b) / b as a percentage with 2 decimals, for display; null when it can't be said. */
export function percentChange(a: string, b: string): string | null {
  const x = Number(a);
  const y = Number(b);
  if (!Number.isFinite(x) || !Number.isFinite(y) || y <= 0) return null;
  return (((x - y) / y) * 100).toFixed(2);
}
