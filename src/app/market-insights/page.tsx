import type { Metadata } from "next";
import Link from "next/link";

import { Notice, PageHero } from "@/components/content/page-parts";
import { FilterForm, FilterSelect } from "@/components/filters/filter-form";
import { DispersionText, FigureTiles, NotEnoughData, RateTypeNote, RegionTable } from "@/components/market/figures";
import { RateChart } from "@/components/market/rate-chart";
import { ReportList } from "@/components/market/report-list";
import { getHistoricalRates, getMarketPairs, getMarketReports, getProviderComparison, getRegionalInsights } from "@/lib/api/endpoints";
import { RATE_TYPES, type HistoricalRates, type MarketPair } from "@/lib/api/types";
import { formatDateTimeUtc } from "@/lib/format";
import { RANGES, RATE_TYPE_OPTIONS, dateRange, parseMarketParams } from "@/lib/market";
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
      <PageHero title="Market insights">
        <p>How exchange rates on Days Rate have moved, and how much providers differ. Past figures only, with no forecasts.</p>
      </PageHero>
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-8 sm:px-6">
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
                Latest reports
              </h2>
              <Link href="/market-insights/reports" className="font-medium text-brand-blue hover:underline">
                All reports
              </Link>
            </div>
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
  const regions = value(regionsResult)?.regions ?? [];

  return (
    <>
      <FilterForm label="Choose what to show" submit="Show" className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-3 lg:grid-cols-[1fr_1fr_1.5fr_auto] lg:items-end">
        <FilterSelect id="days" label="Period" value={String(days)}>
          {RANGES.map((d) => (
            <option key={d} value={d}>
              {d === 365 ? "Last year" : `Last ${d} days`}
            </option>
          ))}
        </FilterSelect>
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
            <div className="space-y-2">
              <h3 className="text-lg font-semibold text-navy">How far apart providers are</h3>
              <DispersionText data={comparison} />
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
