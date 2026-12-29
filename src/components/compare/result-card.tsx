"use client";

import { BadgeCheck, ChevronDown, Info } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { track } from "@/lib/analytics";
import type { ComparisonResult } from "@/lib/api/types";
import { formatAge, formatDateTime, formatDecimal, formatDuration, formatMoney, formatRate, subtractDecimal } from "@/lib/format";
import { DELIVERY_METHOD_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { HandoffButton } from "./handoff-button";

type Props = {
  result: ComparisonResult;
  sendCurrency: string;
  receiveCurrency: string;
  sendAmount: string;
  now: number;
  best: boolean;
  /** Highest current payout among the results, for the "vs best" figure. */
  bestPayout?: string | null;
  onExpired: () => void;
  campaign?: string;
  /** This row's breakdown is the one shown (side panel on wide screens, inline below). */
  selected: boolean;
  onSelect: () => void;
};

const NOT_REPORTED = "Not reported by provider";

/** Desktop column template, shared with the header row in ComparisonResults. */
export const RESULT_COLUMNS = "lg:grid-cols-[minmax(0,1fr)_10.5rem_5.5rem_5rem_6rem_8.5rem]";

export function isExpired(result: ComparisonResult, now: number): boolean {
  return new Date(result.valid_until).getTime() <= now;
}

export function deliveryLabel(result: ComparisonResult) {
  const method = DELIVERY_METHOD_LABELS[result.delivery_method] ?? result.delivery_method;
  return result.estimated_delivery_minutes ? `${method} · ${formatDuration(result.estimated_delivery_minutes)}` : method;
}

function Row({ label, value, muted, strong }: { label: string; value: string; muted?: boolean; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-sm text-cool-grey">{label}</dt>
      <dd className={cn("figures text-right text-sm", muted ? "font-sans text-cool-grey italic" : strong ? "font-semibold text-navy" : "font-medium text-ink")}>
        {value}
      </dd>
    </div>
  );
}

type BreakdownProps = { result: ComparisonResult; sendCurrency: string; receiveCurrency: string; sendAmount: string };

/** How one payout is worked out, line by line, from the backend's own figures. */
export function PayoutBreakdown({ result, sendCurrency, receiveCurrency, sendAmount }: BreakdownProps) {
  const limits =
    result.min_amount || result.max_amount
      ? [result.min_amount ? `${formatMoney(result.min_amount, sendCurrency)} min` : null, result.max_amount ? `${formatMoney(result.max_amount, sendCurrency)} max` : null]
          .filter(Boolean)
          .join(" · ")
      : NOT_REPORTED;
  const converted = subtractDecimal(sendAmount, result.total_fees);
  return (
    <>
      <dl className="divide-y divide-line">
        <Row label="You send" value={formatMoney(sendAmount, sendCurrency)} />
        <Row label="Fixed fee" value={`− ${formatMoney(result.fixed_fee, sendCurrency)}`} />
        <Row label="Variable fee" value={`− ${formatMoney(result.variable_fee, sendCurrency)}`} />
        {converted && !converted.startsWith("-") && <Row label="Converted" value={formatMoney(converted, sendCurrency)} />}
        <Row label="× Provider rate" value={formatRate(result.exchange_rate)} />
        <Row
          label="Spread / markup"
          value={result.spread_bps === null ? NOT_REPORTED : `${formatDecimal(String(result.spread_bps))} bps`}
          muted={result.spread_bps === null}
        />
        <Row label="Recipient gets" value={formatMoney(result.net_payout, receiveCurrency)} strong />
      </dl>
      <div className="mt-4 rounded-lg bg-white p-3 text-xs leading-relaxed text-cool-grey ring-1 ring-line">
        <p className="font-semibold text-ink">Before you go</p>
        <p className="mt-1">
          Rate published <time dateTime={result.last_updated}>{formatDateTime(result.last_updated)}</time>, valid until{" "}
          <time dateTime={result.valid_until}>{formatDateTime(result.valid_until)}</time>. The provider confirms the final rate and checks your identity on
          its own site.
        </p>
        <p className="mt-1">Limits: {limits}.</p>
        <p className="mt-1 flex gap-1.5">
          <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          Calculated by Days Rate from the provider&apos;s published rate and fees. Source: {result.rate_source}. Days Rate never holds or moves your money.
        </p>
      </div>
    </>
  );
}

export function ResultCard({ result, sendCurrency, receiveCurrency, sendAmount, now, best, bestPayout, onExpired, campaign, selected, onSelect }: Props) {
  const expired = isExpired(result, now);
  const breakdownId = `breakdown-${result.id}`;
  const indicative = result.quote_type === "INDICATIVE";
  const gap = bestPayout ? subtractDecimal(result.net_payout, bestPayout) : null;
  const behind = gap !== null && gap.startsWith("-");
  const type = result.institution?.type_label;

  return (
    <article
      aria-labelledby={`provider-${result.id}`}
      className={cn("bg-white transition-colors", best && !expired && "bg-[#f5f9ff] shadow-[inset_3px_0_0_var(--dr-blue)]", expired && "bg-surface")}
    >
      <div className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5", RESULT_COLUMNS)}>
        <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
          <span className="figures w-6 shrink-0 text-sm font-semibold text-cool-grey">#{result.rank}</span>
          <div aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-pale-blue text-base font-semibold text-navy">
            {result.institution?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo dimensions are unknown; served from the API origin
              <img src={result.institution.logo} alt="" className="size-10 object-contain" loading="lazy" />
            ) : (
              result.provider_name.charAt(0)
            )}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 id={`provider-${result.id}`} className="font-semibold leading-snug text-navy">
                {result.provider_name}
              </h3>
              {best && !expired && <Badge className="bg-pale-gold text-gold-deep">Best payout</Badge>}
              <Badge
                variant="outline"
                className={cn("h-5 text-[11px]", indicative ? "border-gold-deep/40 text-gold-deep" : "border-brand-blue/40 text-brand-blue")}
                title={indicative ? "An indicative rate is not a guaranteed offer" : "The provider states this rate is executable"}
              >
                {indicative ? "Indicative" : "Executable"}
              </Badge>
              {result.is_sponsored && (
                <Badge variant="outline" className="border-ink/40 text-ink" title="The provider pays Days Rate for this placement">
                  Sponsored
                </Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-cool-grey">
              {result.provider_verified && (
                <span className="inline-flex items-center gap-1 font-medium text-brand-blue">
                  <BadgeCheck className="size-3.5" aria-hidden="true" />
                  Verified
                </span>
              )}
              {type && (
                <>
                  {result.provider_verified && <span aria-hidden="true">·</span>}
                  <span>{type}</span>
                </>
              )}
              {(result.provider_verified || type) && <span aria-hidden="true">·</span>}
              {expired ? (
                <span className="font-medium text-destructive">Expired — this quotation is no longer current</span>
              ) : (
                <span>
                  updated <time dateTime={result.last_updated}>{formatAge(result.last_updated, now)}</time>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="col-span-2 min-w-0 lg:col-span-1">
          <p className="text-xs text-cool-grey lg:sr-only">Recipient gets</p>
          <p className={cn("figures whitespace-nowrap text-lg font-semibold leading-tight", expired ? "text-cool-grey line-through" : "text-navy")}>
            {formatMoney(result.net_payout, receiveCurrency)}
          </p>
          {gap !== null && !expired && (
            <p className={cn("figures text-xs", behind ? "text-loss" : "text-cool-grey")}>
              {behind ? `−${formatMoney(gap.slice(1), receiveCurrency)} vs best` : "Highest payout"}
            </p>
          )}
        </div>

        <p className="figures col-span-2 -mt-1 text-xs text-cool-grey lg:hidden">
          Rate {formatRate(result.exchange_rate)} · Fees {formatMoney(result.total_fees, sendCurrency)} · <span className="font-sans">{deliveryLabel(result)}</span>
        </p>

        <div className="hidden lg:block">
          <span className="sr-only">Rate </span>
          <span className="figures text-sm font-medium text-ink">{formatRate(result.exchange_rate)}</span>
        </div>
        <div className="hidden lg:block">
          <span className="sr-only">Fees </span>
          <span className="figures text-sm text-ink">{formatMoney(result.total_fees, sendCurrency)}</span>
        </div>
        <div className="hidden lg:block">
          <p className="text-sm text-ink">
            <span className="sr-only">Arrives by </span>
            {DELIVERY_METHOD_LABELS[result.delivery_method] ?? result.delivery_method}
          </p>
          <p className="text-xs text-cool-grey">{formatDuration(result.estimated_delivery_minutes)}</p>
        </div>

        <div className="col-span-2 flex flex-wrap items-center justify-between gap-2 lg:col-span-1 lg:flex-col lg:items-stretch lg:justify-center lg:text-center">
          {result.handoff_available ? (
            <HandoffButton
              resultId={result.id}
              rank={result.rank}
              providerName={result.provider_name}
              netPayout={result.net_payout}
              receiveCurrency={receiveCurrency}
              indicative={indicative}
              disabled={expired}
              onExpired={onExpired}
              campaign={campaign}
              details={{
                sendAmount,
                sendCurrency,
                fees: result.total_fees,
                rate: result.exchange_rate,
                delivery: deliveryLabel(result),
                publishedAt: result.last_updated,
                validUntil: result.valid_until,
                best,
              }}
            />
          ) : (
            <p className="max-w-40 text-xs text-cool-grey">Reference rate — no provider to continue with.</p>
          )}
          <button
            type="button"
            className={cn("inline-flex items-center gap-1 text-xs font-semibold hover:underline", selected ? "text-navy" : "text-brand-blue")}
            aria-expanded={selected}
            aria-controls={breakdownId}
            onClick={() => {
              if (!selected) track("quotation_expanded", { rank: result.rank });
              onSelect();
            }}
          >
            Breakdown
            <ChevronDown className={cn("size-3.5 transition-transform", selected && "rotate-180")} aria-hidden="true" />
          </button>
        </div>
      </div>

      {selected && (
        <div id={breakdownId} className="mx-4 mb-4 rounded-lg border border-line bg-surface p-4 sm:mx-5">
          <PayoutBreakdown result={result} sendCurrency={sendCurrency} receiveCurrency={receiveCurrency} sendAmount={sendAmount} />
        </div>
      )}
    </article>
  );
}
