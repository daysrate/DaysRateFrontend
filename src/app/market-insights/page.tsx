import type { Metadata } from "next";
import Link from "next/link";

import { Notice, PageHero } from "@/components/content/page-parts";
import { FilterForm, FilterSelect } from "@/components/filters/filter-form";
import { DispersionText, FigureTiles, NotEnoughData, RateTypeNote, RegionTable } from "@/components/market/figures";
import { RateChart } from "@/components/market/rate-chart";
import { ReportList } from "@/components/market/report-list";
import { getHistoricalRates, getMarketPairs, getMarketReports, getProviderComparison, getRegionalInsights } from "@/lib/api/endpoints";
import { RATE_TYPES, type HistoricalRates, type MarketPair } from "@/lib/api/types";
import { formatAverage, formatDateTimeUtc, formatDecimal, formatPercent, subtractDecimal, timesThousand } from "@/lib/format";
import { cn } from "@/lib/utils";
import { RANGES, RATE_TYPE_OPTIONS, REPORT_KIND_LABELS, dateRange, parseMarketParams } from "@/lib/market";
import type { RawParams } from "@/lib/query-params";

export const metadata: Metadata = {
  title: "Market insights",
  description: "Exchange rate history, movement and provider differences, worked out from rates collected by Days Rate.",
  alternates: { canonical: "/market-insights" },
};

const value = <T,>(r: PromiseSettledResult<T>) => (r.status === "fulfilled" ? r.value : null);

export default async function MarketInsightsPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const raw = await searchParams;
  const [pairsResult, reportsResult] = await Promise.allSettled([getMarketPairs(), getMarketReports({ page_size: 3 })]);
  const pairs = value(pairsResult);
  const reports = value(reportsResult)?.results ?? [];

  return (
    <>
      <PageHero eyebrow="Market insights" title="Market insights">
        <p>
          What providers on Days Rate actually quoted: averages, spreads and how much they differ. Worked out from published rates, not forecasts or
          advice.
        </p>
      </PageHero>
      <div className="bg-surface">
      <div className="container-page space-y-8 py-8">
        {!pairs ? (
          <Notice failed title="Market insights are temporarily unavailable">
            Please try again in a moment.
          </Notice>
        ) : pairs.length === 0 ? (
          <Notice title="No currency pairs yet" />
        ) : (
          <PairInsights pairs={pairs} raw={raw} />
        )}
        {reports.length > 0 && (
          <section aria-labelledby="reports" className="space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id="reports" className="text-xl font-semibold text-navy">
                Reports
              </h2>
              <Link href="/market-insights/reports" className="font-medium text-brand-blue hover:underline">
                All reports
              </Link>
            </div>
            <nav aria-label="Report types" className="no-scrollbar flex gap-2 overflow-x-auto">
              {(["WEEKLY", "PAIR", "REGIONAL", "RESEARCH"] as const).map((kind) => (
                <Link
                  key={kind}
                  href={`/market-insights/reports?kind=${kind}`}
                  className="whitespace-nowrap rounded-full border border-line bg-white px-3.5 py-1.5 text-sm font-medium text-ink hover:border-brand-blue"
                >
                  {REPORT_KIND_LABELS[kind]}
                </Link>
              ))}
            </nav>
            <ReportList reports={reports} />
          </section>
        )}
        <p className="max-w-3xl text-sm text-cool-grey">
          Figures describe providers on Days Rate, not the whole market, and are not financial advice.{" "}
          <Link href="/market-insights/methodology" className="text-brand-blue hover:underline">
            How we calculate them
          </Link>
        </p>
      </div>
      </div>
    </>
  );
}

async function PairInsights({ pairs, raw }: { pairs: MarketPair[]; raw: RawParams }) {
  const { pair, type, days } = parseMarketParams(raw, pairs.map((p) => p.pair));
  const query = { pair, rate_type: type, ...dateRange(days) };
  const anonymous = type !== "REFERENCE";
  const [historyResult, comparisonResult, regionsResult] = await Promise.allSettled([
    getHistoricalRates(query),
    anonymous ? getProviderComparison(query) : null,
    anonymous ? getRegionalInsights(query) : null,
  ]);
  const history = value(historyResult);
  const comparison = value(comparisonResult)?.comparison;
  // Latest-day spread for every pair, for the "how far apart" table.
  const others = anonymous
    ? await Promise.allSettled(pairs.map((p) => (p.pair === pair ? null : getProviderComparison({ ...query, pair: p.pair }))))
    : [];
  const spreadRows = anonymous
    ? pairs
        .map((p, i) => ({ pair: p.pair, latest: p.pair === pair ? (comparison?.latest ?? null) : (value(others[i])?.comparison.latest ?? null) }))
        .filter((row): row is { pair: string; latest: NonNullable<typeof row.latest> } => row.latest !== null)
    : [];
  const latest = comparison?.latest ?? null;
  const [base, quote] = pair.split("/");
  // (highest − lowest provider rate) × 1,000, exactly: the gap on a 1,000 transfer before fees.
  const gapOn1000 = latest ? subtractDecimal(latest.high, latest.low) : null;
  const gapAmount = gapOn1000 ? timesThousand(gapOn1000) : null;
  const regions = value(regionsResult)?.regions ?? [];

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
      <FilterForm label="Choose what to show" submit="Show" className="grid flex-1 gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-[1fr_1.5fr_auto] sm:items-end">
        <input type="hidden" name="days" value={days} />
        <FilterSelect id="pair" label="Currency pair" value={pair}>
          {pairs.map((p) => (
            <option key={p.pair} value={p.pair}>
              {p.pair}
            </option>
          ))}
        </FilterSelect>
        <FilterSelect id="type" label="Type of rate" value={type}>
          {RATE_TYPES.map((t) => (
            <option key={t} value={t}>
              {RATE_TYPE_OPTIONS[t]}
            </option>
          ))}
        </FilterSelect>
      </FilterForm>
        <nav aria-label="Period" className="inline-flex rounded-lg border border-line bg-white p-1 text-sm">
          {RANGES.map((d) => {
            const label = d === 365 ? "1Y" : `${d}D`;
            return (
              <Link
                key={d}
                href={`/market-insights?${new URLSearchParams({ pair, type, days: String(d) })}`}
                scroll={false}
                aria-current={d === days ? "page" : undefined}
                aria-label={d === 365 ? "Last year" : `Last ${d} days`}
                className={cn("rounded-md px-3.5 py-2 font-medium", d === days ? "bg-navy text-white" : "text-cool-grey hover:text-navy")}
              >
                {label}
              </Link>
            );
          })}
        </nav>
      </div>

      {!history ? (
        <Notice failed title="These figures couldn't be loaded">
          Please try again in a moment.
        </Notice>
      ) : (
        <section aria-labelledby="pair-title" className="space-y-6">
          <div className="space-y-2">
            <h2 id="pair-title" className="text-2xl font-semibold text-navy">
              {history.pair} {anonymous ? "average provider rate" : "reference rate"}
            </h2>
            <RateTypeNote info={history.rate_type} />
            <Freshness data={history} />
          </div>
          {history.summary.days_ok === 0 ? (
            <NotEnoughData summary={history.summary} minimum={history.minimum_providers} />
          ) : (
            <>
              <FigureTiles summary={history.summary} rateType={type} />
              <RateChart series={history.series} label={`Daily ${history.pair} rates, ${history.period.from} to ${history.period.to}`} reference={!anonymous} />
            </>
          )}
          {comparison && comparison.days_ok > 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-navy">How far apart providers are</h3>
              <DispersionText data={comparison} />
              {spreadRows.length > 0 && (
                <div className="relative overflow-x-auto rounded-xl border border-line bg-white">
                  <table className="figures w-full min-w-[560px] text-right text-sm">
                    <caption className="sr-only">Latest day, lowest to highest provider rate, by pair</caption>
                    <thead>
                      <tr className="border-b border-line bg-[#f7f9fc] font-sans text-xs font-semibold uppercase tracking-wide text-cool-grey">
                        <th scope="col" className="px-4 py-3 text-left">Pair</th>
                        <th scope="col" className="px-4 py-3">Lowest</th>
                        <th scope="col" className="px-4 py-3">Median</th>
                        <th scope="col" className="px-4 py-3">Highest</th>
                        <th scope="col" className="px-4 py-3">Gap</th>
                        <th scope="col" className="px-4 py-3">Day</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#edf0f5]">
                      {spreadRows.map(({ pair: name, latest: l }) => {
                        const gap = subtractDecimal(l.high, l.low);
                        const pct = gap && Number(l.low) > 0 ? ((Number(gap) / Number(l.low)) * 100).toFixed(2) : null;
                        return (
                          <tr key={name} className={cn(name === pair && "bg-[#f5f9ff]")}>
                            <th scope="row" className="px-4 py-3 text-left font-sans font-medium text-navy">
                              {name.replace("/", " → ")}
                            </th>
                            <td className="px-4 py-3">{formatAverage(l.low)}</td>
                            <td className="px-4 py-3">{formatAverage(l.median)}</td>
                            <td className="px-4 py-3">{formatAverage(l.high)}</td>
                            <td className="px-4 py-3 font-semibold text-ink">{pct ? formatPercent(pct) : "—"}</td>
                            <td className="px-4 py-3 font-sans text-cool-grey">{l.date}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
          {gapAmount && latest && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-navy px-5 py-5 text-white">
              <div className="max-w-3xl">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gold">What this means if you&apos;re sending</h3>
                <p className="mt-2 leading-relaxed text-white/85">
                  On a <span className="figures font-semibold text-white">1,000 {base}</span> transfer, the gap between the highest and lowest provider
                  rate on {latest.date} was about <span className="figures font-semibold text-white">{formatDecimal(gapAmount, 0)} {quote}</span>, before
                  fees.
                  {history.summary.volatility_pct && (
                    <>
                      {" "}
                      The daily average moved <span className="figures font-semibold text-white">{formatPercent(history.summary.volatility_pct)}</span> a day
                      over this period, so choosing the provider usually matters more than timing.
                    </>
                  )}
                </p>
              </div>
              <Link
                href={`/compare?amount=1000&from=${base}&to=${quote}`}
                className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-navy hover:bg-gold-deep"
              >
                Compare for your amount
              </Link>
            </div>
          )}
          {regions.length > 0 && history.summary.days_ok > 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-navy">By provider country</h3>
              <RegionTable regions={regions} />
              <p className="max-w-3xl text-sm text-cool-grey">
                Countries have different numbers of providers on Days Rate, so compare them with care.
              </p>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function Freshness({ data }: { data: HistoricalRates }) {
  const { latest_rate_at: latest, up_to_date: current } = data.freshness;
  if (!latest) return null;
  return (
    <p className="text-sm text-cool-grey">
      Latest rate received {formatDateTimeUtc(latest)}.
      {!current && <strong className="font-semibold text-navy"> Nothing newer has arrived in the last 24 hours.</strong>}
    </p>
  );
}
