"use client";

import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import type { MarketPoint } from "@/lib/api/types";
import { formatAverage, formatDate } from "@/lib/format";
import { chartRows, type ChartRow } from "@/lib/market";

const STATUS_TEXT = { insufficient: "Too few providers to show an average", no_data: "No rates received" } as const;

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** Daily averages. The line breaks where a day can't be published. */
export function RateChart({
  series,
  label,
  reference = false,
  variant = "band",
}: {
  series: MarketPoint[];
  label: string;
  reference?: boolean;
  /** "band": lowest-to-highest shading. "best": a line for the highest provider rate each day. */
  variant?: "band" | "best";
}) {
  const rows = chartRows(series);
  const last = rows.findLastIndex((r) => r.average !== null);

  return (
    <figure className="space-y-3">
      {!reference && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-cool-grey">
          {variant === "best" && (
            <li className="flex items-center gap-2">
              <span className="h-0.5 w-5 bg-gold-deep" aria-hidden="true" />
              Best provider rate
            </li>
          )}
          <li className="flex items-center gap-2">
            <span className="h-0.5 w-5 bg-brand-blue" aria-hidden="true" />
            Average of providers
          </li>
          {variant === "band" && (
            <li className="flex items-center gap-2">
              <span className="h-3 w-5 bg-brand-blue/15" aria-hidden="true" />
              Lowest to highest provider
            </li>
          )}
        </ul>
      )}
      <div className="h-72 w-full" role="img" aria-label={`${label}. The same figures are in the table below.`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="date"
              tickFormatter={(d: string) => shortDate.format(new Date(d))}
              tick={{ fill: "var(--dr-grey)", fontSize: 12 }}
              tickLine={false}
              axisLine={{ stroke: "var(--border)" }}
              minTickGap={32}
            />
            <YAxis
              domain={["auto", "auto"]}
              width={64}
              tick={{ fill: "var(--dr-grey)", fontSize: 12 }}
              tickFormatter={(v: number) => v.toLocaleString("en-GB", { maximumSignificantDigits: 6 })}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip content={<PointTooltip />} cursor={{ stroke: "var(--dr-grey)", strokeWidth: 1 }} isAnimationActive={false} />
            {!reference && variant === "best" && (
              <Line dataKey="high" stroke="var(--dr-gold-deep)" strokeWidth={2} connectNulls={false} isAnimationActive={false} dot={false} activeDot={{ r: 4 }} />
            )}
            {!reference && variant === "band" && <Area dataKey="band" stroke="none" fill="var(--dr-blue)" fillOpacity={0.12} connectNulls={false} isAnimationActive={false} activeDot={false} />}
            <Line
              dataKey="average"
              stroke="var(--dr-blue)"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              connectNulls={false}
              isAnimationActive={false}
              activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }}
              dot={({ key, cx, cy, index, payload }) =>
                (payload as ChartRow).alone || index === last ? (
                  <circle key={key} cx={cx} cy={cy} r={4} fill="var(--dr-blue)" stroke="#fff" strokeWidth={2} />
                ) : (
                  <g key={key} />
                )
              }
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <SeriesTable series={series} reference={reference} />
    </figure>
  );
}

function PointTooltip({ active, payload }: { active?: boolean; payload?: readonly { payload?: ChartRow }[] }) {
  const point = payload?.[0]?.payload?.point;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-border bg-white px-3 py-2 text-sm shadow-md">
      {point.status === "ok" ? (
        <>
          <p className="figures font-semibold text-navy">{formatAverage(point.average)}</p>
          {point.providers > 1 && (
            <p className="figures text-cool-grey">
              {formatAverage(point.low)} to {formatAverage(point.high)}, {point.providers} providers
            </p>
          )}
        </>
      ) : (
        <p className="text-ink">{STATUS_TEXT[point.status]}</p>
      )}
      <p className="text-cool-grey">{formatDate(point.date)}</p>
    </div>
  );
}

export function SeriesTable({ series, reference }: { series: MarketPoint[]; reference: boolean }) {
  return (
    <details className="text-sm">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-brand-blue">Show the figures as a table</summary>
      <div className="max-h-96 overflow-auto rounded-lg border border-border" tabIndex={0} role="region" aria-label="Daily figures">
        <table className="figures w-full text-right">
          <thead className="sticky top-0 bg-pale-blue text-navy">
            <tr>
              <th scope="col" className="px-3 py-2 text-left">Date</th>
              <th scope="col" className="px-3 py-2">Average</th>
              {!reference && (
                <>
                  <th scope="col" className="px-3 py-2">Lowest</th>
                  <th scope="col" className="px-3 py-2">Highest</th>
                  <th scope="col" className="px-3 py-2">Providers</th>
                </>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {[...series].reverse().map((p) => (
              <tr key={p.date}>
                <th scope="row" className="whitespace-nowrap px-3 py-2 text-left font-normal">{formatDate(p.date)}</th>
                {p.status === "ok" ? (
                  <>
                    <td className="px-3 py-2">{formatAverage(p.average)}</td>
                    {!reference && (
                      <>
                        <td className="px-3 py-2">{formatAverage(p.low)}</td>
                        <td className="px-3 py-2">{formatAverage(p.high)}</td>
                      </>
                    )}
                  </>
                ) : (
                  <td colSpan={reference ? 1 : 3} className="px-3 py-2 text-cool-grey">
                    {STATUS_TEXT[p.status]}
                  </td>
                )}
                {!reference && <td className="px-3 py-2">{p.providers}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
