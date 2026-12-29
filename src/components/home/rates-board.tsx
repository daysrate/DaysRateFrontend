"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { Sparkline } from "@/components/market/sparkline";
import { formatAverage, formatPercent, formatRate } from "@/lib/format";
import { bestRate, dayOverDay, latestOkDay } from "@/lib/market-figures";
import { BOARD_TYPES, loadBoardRows, type BoardRow } from "@/lib/rates-board";
import { cn } from "@/lib/utils";

function compareHref(pair: string) {
  const [from, to] = pair.split("/");
  return `/compare?amount=1000&from=${from}&to=${to}`;
}

function Change({ value }: { value: string | null }) {
  if (value === null) return <span className="text-cool-grey">—</span>;
  const n = Number(value);
  const tone = n > 0 ? "text-gain" : n < 0 ? "text-loss" : "text-cool-grey";
  const arrow = n > 0 ? "▲ " : n < 0 ? "▼ " : "";
  return (
    <span className={`whitespace-nowrap ${tone}`}>
      <span aria-hidden="true">{arrow}</span>
      {formatPercent(value, { signed: true })}
    </span>
  );
}

/**
 * The landing page's rate table, one row per pair: the best current
 * provider rate, today's provider average and its move since the day
 * before, how far apart providers were, how many have a current rate,
 * and the last 7 days. A figure that isn't available shows a dash.
 * The tabs narrow every column to one type of provider; those figures are
 * loaded when the tab is picked.
 */
export function RatesBoard({ rows: allRows, minimumProviders, rateLabel }: { rows: BoardRow[]; minimumProviders: number; rateLabel: string }) {
  const [type, setType] = useState("");
  const pairs = allRows.map((r) => r.pair);
  const typed = useQuery({
    queryKey: ["rates-board", type, pairs],
    queryFn: () => loadBoardRows(pairs, type),
    enabled: type !== "",
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  });
  const loading = type !== "" && (typed.isFetching || !typed.data);
  const rows = type === "" ? allRows : (typed.data ?? allRows);
  const plural = BOARD_TYPES.find((t) => t.value === type)?.plural;

  return (
    <section aria-labelledby="rates-board-heading" className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 id="rates-board-heading" className="text-2xl font-semibold tracking-tight text-navy">
            Provider rates today
          </h2>
          <p className="mt-1 text-sm text-cool-grey">Best and average rates published by verified providers on Days Rate. {rateLabel}.</p>
        </div>
        <div role="group" aria-label="Provider type" className="flex max-w-full gap-1 overflow-x-auto rounded-[10px] bg-[#e8edf4] p-1 text-[13px] font-semibold no-scrollbar">
          {BOARD_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={type === t.value}
              onClick={() => setType(t.value)}
              className={cn(
                "whitespace-nowrap rounded-[7px] px-3.5 py-2",
                type === t.value ? "bg-white text-navy shadow-[0_1px_2px_rgba(0,0,0,0.08)]" : "text-cool-grey hover:text-navy",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <div
        className={cn("relative mt-5 overflow-x-auto rounded-xl border border-line bg-white transition-opacity", loading && "opacity-50")}
        aria-busy={loading || undefined}
      >
        <table className="w-full min-w-[820px] text-sm">
          <caption className="sr-only">Best and average provider rate, daily change, spread, providers and 7-day trend by currency pair</caption>
          <thead>
            <tr className="border-b border-line bg-[#f7f9fc] text-left text-xs font-semibold uppercase tracking-wide text-cool-grey">
              <th scope="col" className="px-4 py-3">Pair</th>
              <th scope="col" className="px-4 py-3 text-right">Best rate</th>
              <th scope="col" className="px-4 py-3 text-right">Average</th>
              <th scope="col" className="px-4 py-3 text-right">
                <abbr title="Daily provider average, change from the day before" className="no-underline">1 day</abbr>
              </th>
              <th scope="col" className="px-4 py-3 text-right">Best vs worst</th>
              <th scope="col" className="px-4 py-3 text-right">Providers</th>
              <th scope="col" className="px-4 py-3">7-day trend</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Compare</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf0f5]">
            {rows.map(({ pair, current, history }) => {
              const series = history?.series ?? [];
              const best = current ? bestRate(current) : null;
              const today = latestOkDay(series);
              const change = dayOverDay(series);
              return (
                <tr key={pair} className="hover:bg-[#f7faff]">
                  <th scope="row" className="px-4 py-3.5 text-left font-semibold text-navy">
                    {pair.replace("/", " → ")}
                  </th>
                  <td className="figures px-4 py-3.5 text-right font-semibold text-ink">{best ? formatRate(best.rate) : <Dash />}</td>
                  <td className="figures px-4 py-3.5 text-right">{today ? formatAverage(today.average) : <Dash />}</td>
                  <td className="figures px-4 py-3.5 text-right">
                    <Change value={change?.pct ?? null} />
                  </td>
                  <td className="figures px-4 py-3.5 text-right">{today?.spread_pct ? formatPercent(today.spread_pct) : <Dash />}</td>
                  <td className="figures px-4 py-3.5 text-right">{current ? current.length : <Dash />}</td>
                  <td className="px-4 py-3.5">
                    <Sparkline series={series.slice(-7)} label={`${pair} daily average, last 7 days`} />
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <Link href={compareHref(pair)} className="text-[13px] font-semibold text-brand-blue hover:text-navy">
                      Compare →
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-cool-grey">
        {plural && (
          <>
            Showing {plural} only. A type&apos;s average and spread are held back
            when too few of its providers published, or when they could be used to work out other providers&apos; rates.{" "}
          </>
        )}
        Indicative provider rates, not offers. &ldquo;Average&rdquo; and &ldquo;Best vs worst&rdquo; are for the latest day, which counts only when at least{" "}
        {minimumProviders} providers published. &ldquo;Best vs worst&rdquo; is how far apart the highest and lowest provider rates were.{" "}
        <Link href="/market-insights/methodology" className="text-brand-blue hover:underline">
          How we calculate these
        </Link>
        {" · "}
        <Link href="/rates" className="font-semibold text-brand-blue hover:underline">
          All pairs →
        </Link>
      </p>
    </section>
  );
}

function Dash() {
  return <span className="font-sans text-cool-grey">—</span>;
}
