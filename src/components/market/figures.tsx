import type { MarketDispersion, MarketFigures, MarketRegion, RateType, RateTypeInfo } from "@/lib/api/types";
import { formatAverage, formatPercent } from "@/lib/format";

/** Says what kind of rate this is, next to every set of figures. */
export function RateTypeNote({ info }: { info: RateTypeInfo }) {
  return (
    <p className="max-w-3xl text-sm text-cool-grey">
      <strong className="font-semibold text-navy">{info.label}.</strong> {info.meaning}
    </p>
  );
}

export function FigureTiles({ summary: s, rateType }: { summary: MarketFigures; rateType: RateType }) {
  const tiles: [string, string, string][] = [
    ["Average over the period", formatAverage(s.period_average), `${s.days_ok} of ${s.days_total} days had enough data`],
    [
      "Change over period",
      formatPercent(s.change_pct, { signed: true }),
      s.first && s.last ? `${formatAverage(s.first.average)} → ${formatAverage(s.last.average)}` : "First to last published day",
    ],
    ["Highest day", formatAverage(s.highest_daily_average), "Highest daily average"],
    ["Lowest day", formatAverage(s.lowest_daily_average), "Lowest daily average"],
    [
      "Volatility",
      formatPercent(s.volatility_pct),
      s.volatility_pct === null ? "Not enough consecutive days yet" : `Typical daily movement, from ${s.volatility_sample} changes`,
    ],
  ];
  if (rateType !== "REFERENCE") {
    tiles.push([
      "Average buy/sell spread",
      formatPercent(s.average_spread_pct),
      s.providers_min === s.providers_max ? `${s.providers_max} providers a day` : `${s.providers_min} to ${s.providers_max} providers a day`,
    ]);
  }
  return (
    <dl className="grid gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
      {tiles.map(([label, value, note]) => (
        <div key={label} className="bg-white p-4">
          <dt className="text-sm text-cool-grey">{label}</dt>
          <dd className="figures mt-1 text-2xl font-semibold text-navy">{value}</dd>
          <dd className="mt-1 text-sm text-cool-grey">{note}</dd>
        </div>
      ))}
    </dl>
  );
}

export function NotEnoughData({ summary, minimum }: { summary: MarketFigures; minimum: number }) {
  return (
    <div role="status" className="rounded-xl border border-line bg-white px-6 py-10 text-center">
      <p className="text-lg font-semibold text-navy">Not enough data for this period</p>
      <p className="mx-auto mt-2 max-w-lg text-sm text-cool-grey">
        {summary.quotes === 0
          ? "No validated rates of this type were received in this period."
          : `We publish an average only when at least ${minimum} providers contribute. The most on any day in this period was ${summary.providers_max}.`}
      </p>
    </div>
  );
}

export function RegionTable({ regions }: { regions: MarketRegion[] }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="figures w-full bg-white text-right text-sm">
        <thead className="bg-[#f7f9fc] text-xs uppercase tracking-wide text-cool-grey">
          <tr>
            <th scope="col" className="px-4 py-3 text-left">Provider country</th>
            <th scope="col" className="px-4 py-3">Average</th>
            <th scope="col" className="px-4 py-3">Change</th>
            <th scope="col" className="px-4 py-3">Days with enough data</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {regions.map((r) => (
            <tr key={r.country}>
              <th scope="row" className="px-4 py-3 text-left font-medium text-navy">{r.country_name}</th>
              {r.summary.days_ok > 0 ? (
                <>
                  <td className="px-4 py-3">{formatAverage(r.summary.period_average)}</td>
                  <td className="px-4 py-3">{formatPercent(r.summary.change_pct, { signed: true })}</td>
                </>
              ) : (
                <td colSpan={2} className="px-4 py-3 text-cool-grey">Too few providers</td>
              )}
              <td className="px-4 py-3">
                {r.summary.days_ok} of {r.summary.days_total}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function DispersionText({ data }: { data: MarketDispersion }) {
  if (!data.latest || data.average_gap_pct === null) return null;
  return (
    <p className="max-w-3xl">
      On a typical day the highest and lowest rates were <strong className="text-navy">{formatPercent(data.average_gap_pct)}</strong> apart, and at most{" "}
      {formatPercent(data.widest_gap_pct)}. On the latest published day, {data.latest.providers} providers ranged from {formatAverage(data.latest.low)} to{" "}
      {formatAverage(data.latest.high)}.
    </p>
  );
}
