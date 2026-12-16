import "server-only";

import { getCountries, getCurrencies, getCurrencyPairs, getCurrentRates } from "./api/endpoints";
import type { Country, Currency, CurrencyPair, Quotation } from "./api/types";

export type CalculatorData = {
  currencies: Currency[] | null;
  /** null = couldn't load; the calculator then skips the client-side corridor check. */
  pairs: CurrencyPair[] | null;
  countries: Country[];
};

export async function loadCalculatorData(): Promise<CalculatorData> {
  const [currencies, pairs, countries] = await Promise.allSettled([getCurrencies(), getCurrencyPairs(), getCountries()]);
  return {
    currencies: currencies.status === "fulfilled" ? currencies.value : null,
    pairs: pairs.status === "fulfilled" ? pairs.value : null,
    countries: countries.status === "fulfilled" ? countries.value : [],
  };
}

export type TickerItem = { pair: string; quotation: Quotation | null };

export function tickerPairs(): string[] {
  return (process.env.NEXT_PUBLIC_TICKER_PAIRS ?? "USD/NGN,GBP/NGN,EUR/NGN,USD/EUR,GBP/USD")
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter((p) => /^[A-Z]{3}\/[A-Z]{3}$/.test(p));
}

/** Most recent CURRENT quotation per pair; null when there is none. */
export async function loadTicker(): Promise<TickerItem[]> {
  const pairs = tickerPairs();
  const results = await Promise.allSettled(pairs.map((pair) => getCurrentRates(pair)));
  return pairs.map((pair, i) => {
    const r = results[i];
    if (r.status !== "fulfilled" || r.value.length === 0) return { pair, quotation: null };
    const latest = [...r.value].sort((a, b) => b.rate_timestamp.localeCompare(a.rate_timestamp))[0];
    return { pair, quotation: latest };
  });
}
