"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { DeliveryMethod } from "@/lib/api/types";
import { formatAge, formatDuration, formatMoney } from "@/lib/format";
import { DELIVERY_METHOD_LABELS } from "@/lib/labels";

export type QuoteOffer = {
  rank: number;
  provider_name: string;
  provider_verified: boolean;
  net_payout: string;
  delivery_method: DeliveryMethod | "";
  estimated_delivery_minutes: number | null;
  last_updated: string;
};
export type Quote = { pair: string | null; offers: QuoteOffer[] };

type Args = { amount: string; from: string; to: string; method: string };

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

async function fetchQuote(body: Args): Promise<Quote> {
  const res = await fetch("/api/quote", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

export type BestOffer =
  | { status: "idle" | "loading" | "error" }
  | { status: "unsupported" | "none" }
  | { status: "ready"; offers: QuoteOffer[]; newest: string };

/**
 * The live answer for what's typed: every provider's payout, best first,
 * straight from the comparison engine. Nothing is shown while a new answer
 * loads, so an old figure never sits next to a new amount.
 */
export function useBestOffer({ amount, from, to, method }: Args): BestOffer {
  const clean = amount.replace(/,/g, "").trim();
  const valid = /^\d{1,12}(\.\d{1,2})?$/.test(clean) && Number(clean) > 0 && /^[A-Z]{3}$/.test(from) && /^[A-Z]{3}$/.test(to) && from !== to;
  const args = useDebounced({ amount: clean, from, to, method }, 400);
  const settled = args.amount === clean && args.from === from && args.to === to && args.method === method;

  const { data, isError, isFetching } = useQuery({
    queryKey: ["quote", args],
    queryFn: () => fetchQuote(args),
    enabled: valid && settled,
    staleTime: 30_000,
    retry: false,
  });

  if (!valid) return { status: "idle" };
  if (isError && settled) return { status: "error" };
  if (!settled || isFetching || !data) return { status: "loading" };
  if (data.offers.length === 0) return { status: data.pair ? "none" : "unsupported" };
  const newest = data.offers.reduce((a, o) => (o.last_updated > a ? o.last_updated : a), data.offers[0].last_updated);
  return { status: "ready", offers: data.offers, newest };
}

/** The top three providers under the landing card's best payout. */
export function TopOffers({ offers, newest, to }: { offers: QuoteOffer[]; newest: string; to: string }) {
  const shown = offers.slice(0, 3);
  return (
    <table className="w-full text-sm">
      <caption className="pb-2 text-left text-xs text-cool-grey">
        Top {shown.length} of {offers.length} {offers.length === 1 ? "provider" : "providers"} · updated <time dateTime={newest}>{formatAge(newest)}</time>
      </caption>
      <tbody>
        {shown.map((o, i) => (
          <tr key={`${o.rank}-${o.provider_name}`} className="border-t border-[#edf0f5]">
            <td className="min-w-0 py-2.5 pr-3">
              <span className="font-semibold text-ink">{o.provider_name}</span>
              {i === 0 && <span className="ml-2 rounded bg-[#e6f6ee] px-1.5 py-0.5 text-[11px] font-semibold text-gain">BEST</span>}
              <span className="block text-xs text-cool-grey">
                {[o.delivery_method ? DELIVERY_METHOD_LABELS[o.delivery_method] : null, o.estimated_delivery_minutes ? formatDuration(o.estimated_delivery_minutes) : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </td>
            <td className={`figures whitespace-nowrap py-2.5 text-right ${i === 0 ? "font-semibold text-ink" : "text-ink"}`}>{formatMoney(o.net_payout, to)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
