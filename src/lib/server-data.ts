import "server-only";

import { getCountries, getCurrencies, getCurrencyPairs, getCurrentRates, getHistoricalRates } from "./api/endpoints";
import type { Country, Currency, CurrencyPair, Quotation } from "./api/types";
import { bestRate, dayOverDay } from "./market-figures";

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

export type TickerItem = { pair: string; best: { rate: string; quote: Quotation } | null; change: string | null };

export function tickerPairs(): string[] {
  return (process.env.NEXT_PUBLIC_TICKER_PAIRS ?? "USD/NGN,GBP/NGN,EUR/NGN,USD/EUR,GBP/USD")
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter((p) => /^[A-Z]{3}\/[A-Z]{3}$/.test(p));
}

/** Best current provider rate per pair, and the daily average's move since the day before. */
export async function loadTicker(): Promise<TickerItem[]> {
  const pairs = tickerPairs();
  const [current, history] = await Promise.all([
    Promise.allSettled(pairs.map((pair) => getCurrentRates(pair))),
    Promise.allSettled(pairs.map((pair) => getHistoricalRates({ pair }))),
  ]);
  return pairs.map((pair, i) => {
    const c = current[i];
    const h = history[i];
    return {
      pair,
      best: c.status === "fulfilled" ? bestRate(c.value) : null,
      change: h.status === "fulfilled" ? (dayOverDay(h.value.series)?.pct ?? null) : null,
    };
  });
}
