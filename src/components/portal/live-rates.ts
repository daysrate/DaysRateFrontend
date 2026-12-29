"use client";

import { useQueries, useQuery } from "@tanstack/react-query";

import { getCurrentRates } from "@/lib/api/endpoints";
import type { Quotation } from "@/lib/api/types";
import { portal, rows, type Page } from "@/lib/portal/api";
import { engineRate, isGreater, payoutOn1000, rankAmong } from "@/lib/portal/standing";
import type { OwnQuotation } from "@/lib/portal/types";

export const useOwnRates = (id: number) =>
  useQuery({ queryKey: ["own-rates", id], queryFn: async () => rows(await portal<Page<OwnQuotation>>("GET", `institutions/${id}/rates`)) });

/** Other providers' live rates for each pair, from the public comparison data. */
export function useMarket(pairs: string[]) {
  const results = useQueries({
    queries: pairs.map((pair) => ({ queryKey: ["current-rates", pair], queryFn: () => getCurrentRates(pair), staleTime: 60_000 })),
  });
  return new Map(pairs.map((pair, i) => [pair, results[i]?.data as Quotation[] | undefined]));
}

export type LiveRow = {
  quote: OwnQuotation;
  /** Shown to customers right now (in the public current rates). */
  live: boolean;
  /** Its freshness limit has passed. */
  stale: boolean;
  payout: string | null;
  bestRate: string | null;
  rank: { rank: number; of: number } | null;
};

/** Your newest accepted rate per pair and branch, how it ranks today, and whether customers see it. */
export function liveRows(own: OwnQuotation[], market: Map<string, Quotation[] | undefined>, now = Date.now()): LiveRow[] {
  const seen = new Set<string>();
  const newest = own.filter((q) => {
    if (q.status !== "CURRENT") return false;
    const key = `${q.pair}|${q.branch ?? ""}|${q.delivery_method}`;
    if (seen.has(key)) return false; // history is newest first
    seen.add(key);
    return true;
  });
  return newest.map((quote) => {
    const others = market.get(quote.pair);
    const stale = !!quote.stale_at && new Date(quote.stale_at).getTime() <= now;
    const payout = payoutOn1000(quote);
    if (!others) return { quote, live: false, stale, payout, bestRate: null, rank: null };
    const live = others.some((o) => o.id === quote.id);
    const rest = others.filter((o) => o.id !== quote.id && o.source_name !== quote.source_name);
    const all = live ? [...rest, quote] : rest;
    const best = all.reduce<{ p: string | null; rate: string | null }>(
      (acc, o) => {
        const p = payoutOn1000(o);
        if (p === null) return acc;
        return acc.p === null || isGreater(p, acc.p) ? { p, rate: engineRate(o) } : acc;
      },
      { p: null, rate: null },
    );
    return { quote, live, stale, payout, bestRate: best.rate, rank: payout ? rankAmong(payout, rest.map(payoutOn1000)) : null };
  });
}
