import type { Metadata } from "next";
import Link from "next/link";

import { Notice } from "@/components/content/page-parts";
import { RateTypeNote } from "@/components/market/figures";
import { RateChart } from "@/components/market/rate-chart";
import { buttonVariants } from "@/components/ui/button";
import { getCurrencies, getCurrencyPairs, getCurrentRates, getHistoricalRates, getMarketSummary } from "@/lib/api/endpoints";
import type { Quotation } from "@/lib/api/types";
import { formatAge, formatAverage, formatDateTimeUtc, formatDecimal, formatDuration, formatPercent, formatRate, subtractDecimal } from "@/lib/format";
import { bestRate, dayOverDay, latestOkDay } from "@/lib/market-figures";
import { DELIVERY_METHOD_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Live rates",
  description: "The rates providers on Days Rate have published right now, and each pair's average over the last 30 days.",
  alternates: { canonical: "/rates" },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const PERIODS: [string, number][] = [
  ["7D", 7],
  ["30D", 30],
  ["90D", 90],
  ["1Y", 365],
];

function sellFirst(a: Quotation, b: Quotation) {
  return Number(b.sell_rate ?? b.mid_rate ?? 0) - Number(a.sell_rate ?? a.mid_rate ?? 0);
}

/** Fixed fee plus the percentage fee on a 1,000 transfer, exactly. */
function feesOn1000(q: Quotation): string | null {
  if (!q.fixed_fee && (q.variable_fee_bps === null || q.variable_fee_bps === undefined)) return null;
  const bps = q.variable_fee_bps ?? 0;
  return subtractDecimal(q.fixed_fee || "0", `-${Math.floor(bps / 10)}.${bps % 10}`);
}

/** Whole units for large rates (1,501), four decimals for small ones (1.2648). */
function rangeEnd(v: string) {
  return formatDecimal(v, Math.abs(Number(v)) >= 100 ? 0 : 4);
}

function isoDay(d: Date) {
  return d.toISOString().slice(0, 10);
}

function Tile({ label, value, note }: { label: string; value: React.ReactNode; note?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-3.5">
      <p className="text-xs text-cool-grey">{label}</p>
      <p className="figures mt-1 text-lg font-semibold text-navy">{value}</p>
      {note && <p className="text-xs text-cool-grey">{note}</p>}
    </div>
  );
}

export default async function LiveRatesPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const raw = params.pair;
  const days = PERIODS.find(([key]) => key === params.period)?.[1] ?? 30;
  const periodKey = PERIODS.find(([, n]) => n === days)![0];
  const [pairs, summary, currencies] = await Promise.all([
    getCurrencyPairs().catch(() => null),
    getMarketSummary({}).catch(() => null),
    getCurrencies().catch(() => null),
  ]);
  const names = (pairs ?? []).filter((p) => p.is_active).map((p) => `${p.base}/${p.quote}`);
  const asked = typeof raw === "string" ? raw.toUpperCase() : "";
  const pair = names.includes(asked) ? asked : names[0];
  const today = new Date();
  const from = isoDay(new Date(today.getTime() - (days - 1) * 86_400_000));
  const [quotes, history, chart] = pair
    ? await Promise.all([
        getCurrentRates(pair).catch(() => null),
        getHistoricalRates({ pair }).catch(() => null),
        days === 30 ? Promise.resolve(null) : getHistoricalRates({ pair, from, to: isoDay(today) }).catch(() => null),
      ])
    : [null, null, null];
  const chartHistory = days === 30 ? history : chart;
  const [base, quote] = pair ? pair.split("/") : ["", ""];
  const nameOf = (code: string) => currencies?.find((c) => c.code === code)?.name ?? code;

  const best = quotes ? bestRate(quotes) : null;
  const latestQuote = quotes?.reduce<string | null>((a, q) => (!a || q.rate_timestamp > a ? q.rate_timestamp : a), null) ?? null;
  const day = history ? latestOkDay(history.series) : null;
  const move = history ? dayOverDay(history.series) : null;
  const moveAbs = move && move.from.average && move.to.average ? subtractDecimal(move.to.average, move.from.average) : null;
  const href = (next: Record<string, string>) => `/rates?${new URLSearchParams({ ...(pair ? { pair } : {}), ...(periodKey !== "30D" ? { period: periodKey } : {}), ...next })}`;

  return (
    <>
      <section className="bg-navy text-white">
        <div className="container-page pb-8 pt-6">
          {names.length > 1 && (
            <nav aria-label="Currency pairs" className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto pb-6">
              {names.map((name) => (
                <Link
                  key={name}
                  href={`/rates?pair=${encodeURIComponent(name)}`}
                  aria-current={name === pair ? "page" : undefined}
                  className={cn(
                    "figures whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium",
                    name === pair ? "bg-white text-navy" : "text-white/70 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {name.replace("/", " → ")}
                </Link>
              ))}
            </nav>
          )}
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-gold">Live rates</p>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{pair ? `${base} → ${quote}` : "Live rates"}</h1>
              {pair && (
                <p className="mt-0.5 text-sm text-white/70">
                  {nameOf(base)} to {nameOf(quote)} · provider rates
                </p>
              )}
              {best && (
                <div className="mt-4 flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <p className="figures text-4xl font-semibold sm:text-5xl">{formatRate(best.rate)}</p>
                  {move && moveAbs && (
                    <p className={cn("figures text-sm", Number(move.pct) > 0 ? "text-[#4ade80]" : Number(move.pct) < 0 ? "text-[#f87171]" : "text-white/60")}>
                      <span aria-hidden="true">{Number(move.pct) > 0 ? "▲ " : Number(move.pct) < 0 ? "▼ " : ""}</span>
                      {moveAbs.startsWith("-") ? "−" : "+"}
                      {formatDecimal(moveAbs.replace("-", ""), 2)} ({Number(move.pct) > 0 ? "+" : ""}
                      {move.pct}%)
                      <span className="font-sans text-white/50"> daily average vs the day before</span>
                    </p>
                  )}
                </div>
              )}
              {best && quotes && latestQuote && (
                <p className="mt-1 text-sm text-white/60">
                  Best rate from {quotes.length} {quotes.length === 1 ? "provider" : "providers"} · updated{" "}
                  <time dateTime={latestQuote}>{formatAge(latestQuote)}</time> · {best.quote.quote_type === "INDICATIVE" ? "indicative" : "executable"}
                </p>
              )}
            </div>
            {pair && (
              <Link
                href={`/compare?amount=1000&from=${base}&to=${quote}`}
                className={cn(buttonVariants({ size: "lg" }), "bg-gold px-5 font-semibold text-navy hover:bg-gold-deep")}
              >
                Compare for your amount
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="bg-surface">
        <div className="container-page space-y-8 py-8">
          {!pairs ? (
            <Notice failed title="Live rates are temporarily unavailable">
              Please try again in a moment. No rates are shown rather than risk showing out-of-date ones.
            </Notice>
          ) : !pair ? (
            <Notice title="No currency pairs yet">Pairs appear here once providers publish rates for them.</Notice>
          ) : (
            <>
              {history && (
                <section aria-label={`${pair} today`} className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
                  <Tile label="Average today" value={day ? formatAverage(day.average) : "—"} note={day ? `${day.providers} providers` : "Too few providers today"} />
                  <Tile label="Lowest today" value={day ? formatAverage(day.low) : "—"} />
                  <Tile label="Best vs worst" value={day?.spread_pct ? formatPercent(day.spread_pct) : "—"} note="highest vs lowest rate" />
                  <Tile
                    label="30-day range"
                    value={
                      history.summary.lowest_daily_average && history.summary.highest_daily_average
                        ? `${rangeEnd(history.summary.lowest_daily_average)} – ${rangeEnd(history.summary.highest_daily_average)}`
                        : "—"
                    }
                    note="daily averages"
                  />
                  <Tile label="Providers reporting" value={quotes ? quotes.length : "—"} note="with a current rate" />
                </section>
              )}

              <section aria-labelledby="trend-heading" className="space-y-3 rounded-xl border border-line bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="trend-heading" className="text-lg font-semibold text-navy">
                    {pair}, {periodKey === "1Y" ? "last 12 months" : `last ${days} days`}
                  </h2>
                  <nav aria-label="Chart period" className="inline-flex rounded-lg border border-line p-0.5 text-sm">
                    {PERIODS.map(([key]) => (
                      <Link
                        key={key}
                        href={href({ period: key })}
                        scroll={false}
                        aria-current={key === periodKey ? "page" : undefined}
                        className={cn("rounded-md px-3 py-1 font-medium", key === periodKey ? "bg-navy text-white" : "text-cool-grey hover:text-navy")}
                      >
                        {key}
                      </Link>
                    ))}
                  </nav>
                </div>
                {chartHistory ? (
                  <RateChart series={chartHistory.series} variant="best" label={`Daily best and average ${pair} provider rates, ${chartHistory.period.from} to ${chartHistory.period.to}`} />
                ) : (
                  <p className="py-10 text-center text-sm text-cool-grey">The rate history couldn&apos;t be loaded. Please try again in a moment.</p>
                )}
                <p className="text-xs text-cool-grey">
                  Past provider rates on Days Rate, not the whole market and not a forecast. A day appears only when at least{" "}
                  {chartHistory?.minimum_providers ?? 3} providers published.
                </p>
              </section>

              <section aria-labelledby="current-heading" className="space-y-3">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <h2 id="current-heading" className="text-xl font-semibold text-navy">
                    Every provider&apos;s {base} → {quote} rate
                  </h2>
                  <p className="text-sm text-cool-grey">Fees are for a 1,000 {base} transfer</p>
                </div>
                {quotes === null ? (
                  <Notice failed title="Current rates couldn't be loaded">Please try again in a moment.</Notice>
                ) : quotes.length === 0 ? (
                  <Notice title={`No current ${pair} rates`}>No provider has published a rate for this pair recently enough to show as current.</Notice>
                ) : (
                  <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
                    <table className="w-full min-w-[720px] text-sm">
                      <caption className="sr-only">Current {pair} rates by provider</caption>
                      <thead>
                        <tr className="border-b border-line bg-[#f7f9fc] text-left text-xs font-semibold uppercase tracking-wide text-cool-grey">
                          <th scope="col" className="px-4 py-3">Provider</th>
                          <th scope="col" className="px-4 py-3 text-right">Rate</th>
                          <th scope="col" className="px-4 py-3 text-right">Buy</th>
                          <th scope="col" className="px-4 py-3 text-right">Fees</th>
                          <th scope="col" className="px-4 py-3">Delivery</th>
                          <th scope="col" className="px-4 py-3">Updated</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#edf0f5]">
                        {[...quotes].sort(sellFirst).map((q) => {
                          const fees = feesOn1000(q);
                          return (
                            <tr key={q.id} className={cn(best?.quote.id === q.id && "bg-[#f5f9ff]")}>
                              <th scope="row" className="px-4 py-3 text-left font-semibold text-navy">
                                {q.source_name}
                                <span
                                  className={cn(
                                    "ml-2 rounded border px-1.5 py-px text-[11px] font-medium",
                                    q.quote_type === "INDICATIVE" ? "border-gold-deep/40 text-gold-deep" : "border-brand-blue/40 text-brand-blue",
                                  )}
                                >
                                  {q.quote_type === "INDICATIVE" ? "Indicative" : "Executable"}
                                </span>
                              </th>
                              <td className="figures px-4 py-3 text-right font-semibold text-ink">{formatRate(q.sell_rate ?? q.mid_rate)}</td>
                              <td className="figures px-4 py-3 text-right text-cool-grey">{formatRate(q.buy_rate)}</td>
                              <td className="figures px-4 py-3 text-right">
                                {fees ? `${formatDecimal(fees, 2)} ${base}` : "—"}
                                {fees && (
                                  <span className="block text-[11px] text-cool-grey">
                                    {formatDecimal(q.fixed_fee || "0", 2)} {base} + {formatDecimal(String((q.variable_fee_bps ?? 0) / 100), 2)}%
                                  </span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-cool-grey">
                                {q.delivery_method ? DELIVERY_METHOD_LABELS[q.delivery_method] : "—"}
                                {q.estimated_delivery_minutes != null && ` · ${formatDuration(q.estimated_delivery_minutes)}`}
                              </td>
                              <td className="px-4 py-3 text-cool-grey">
                                <time dateTime={q.rate_timestamp}>{formatAge(q.rate_timestamp)}</time>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
                <p className="text-xs text-cool-grey">
                  Sorted by headline rate. The best rate is not always the best payout once fees are taken:{" "}
                  <Link href={`/compare?amount=1000&from=${base}&to=${quote}`} className="font-medium text-brand-blue hover:underline">
                    compare for your amount
                  </Link>{" "}
                  to see what arrives.
                </p>
              </section>
            </>
          )}

          {summary && summary.pairs.length > 0 && (
            <section aria-labelledby="average-heading" className="space-y-3">
              <h2 id="average-heading" className="text-xl font-semibold text-navy">
                All pairs: averages
              </h2>
              <RateTypeNote info={summary.rate_type} />
              <p className="text-sm text-cool-grey">
                {summary.period.from} to {summary.period.to}.{" "}
                {summary.freshness.latest_rate_at
                  ? `Latest rate received ${formatDateTimeUtc(summary.freshness.latest_rate_at)}${summary.freshness.up_to_date ? "." : ", which is not recent: treat these figures as out of date."}`
                  : "No rate has been received in this period."}
              </p>
              <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
                <table className="figures w-full text-right text-sm">
                  <caption className="sr-only">Average rate and change by currency pair</caption>
                  <thead>
                    <tr className="border-b border-line bg-[#f7f9fc] font-sans text-xs font-semibold uppercase tracking-wide text-cool-grey">
                      <th scope="col" className="px-4 py-3 text-left">Pair</th>
                      <th scope="col" className="px-4 py-3">Average</th>
                      <th scope="col" className="px-4 py-3">Change</th>
                      <th scope="col" className="px-4 py-3">Days with enough data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#edf0f5]">
                    {summary.pairs.map(({ pair: name, summary: s }) => (
                      <tr key={name}>
                        <th scope="row" className="px-4 py-3 text-left font-medium text-navy">
                          <Link href={`/rates?pair=${encodeURIComponent(name)}`} className="hover:text-brand-blue">
                            {name}
                          </Link>
                        </th>
                        <td className="px-4 py-3">{s.period_average === null ? <span className="font-sans text-cool-grey">Not enough data</span> : formatAverage(s.period_average)}</td>
                        <td className="px-4 py-3">{s.change_pct === null ? <span className="font-sans text-cool-grey">Not enough data</span> : formatPercent(s.change_pct, { signed: true })}</td>
                        <td className="px-4 py-3">
                          {s.days_ok} of {s.days_total}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="max-w-3xl text-xs text-cool-grey">
                We publish an average for a day only when at least {summary.minimum_providers} providers contribute, so a pair with too few providers shows
                &ldquo;Not enough data&rdquo; and never a guess. Figures describe providers on Days Rate, not the whole market, and are not financial advice.{" "}
                <Link href="/market-insights/methodology" className="text-brand-blue hover:underline">
                  How we calculate them
                </Link>
                .
              </p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
