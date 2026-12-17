"use client";

import { useState } from "react";
import { BadgeCheck, ChevronDown, Clock, Info } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { track } from "@/lib/analytics";
import type { ComparisonResult } from "@/lib/api/types";
import { formatAge, formatDateTime, formatDecimal, formatDuration, formatMoney, formatRate } from "@/lib/format";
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
  onExpired: () => void;
  campaign?: string;
};

const NOT_REPORTED = "Not reported by provider";

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-1.5">
      <dt className="text-sm text-cool-grey">{label}</dt>
      <dd className={cn("text-right text-sm figures", muted ? "text-cool-grey italic" : "font-medium text-ink")}>{value}</dd>
    </div>
  );
}

export function isExpired(result: ComparisonResult, now: number): boolean {
  return new Date(result.valid_until).getTime() <= now;
}

export function ResultCard({ result, sendCurrency, receiveCurrency, sendAmount, now, best, onExpired, campaign }: Props) {
  const [open, setOpen] = useState(false);
  const expired = isExpired(result, now);
  const breakdownId = `breakdown-${result.id}`;
  const indicative = result.quote_type === "INDICATIVE";

  const limits =
    result.min_amount || result.max_amount
      ? [
          result.min_amount ? `min ${formatMoney(result.min_amount, sendCurrency)}` : null,
          result.max_amount ? `max ${formatMoney(result.max_amount, sendCurrency)}` : null,
        ]
          .filter(Boolean)
          .join(" · ")
      : NOT_REPORTED;

  return (
    <article
      aria-labelledby={`provider-${result.id}`}
      className={cn(
        "rounded-xl border bg-white p-5 shadow-sm transition-colors",
        best && !expired ? "border-brand-blue ring-1 ring-brand-blue/30" : "border-border",
        expired && "bg-muted/60",
      )}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <div
            aria-hidden="true"
            className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-pale-blue text-lg font-semibold text-navy"
          >
            {result.institution?.logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- logo dimensions are unknown; served from the API origin
              <img src={result.institution.logo} alt="" className="size-12 rounded-lg object-contain" loading="lazy" />
            ) : (
              result.provider_name.charAt(0)
            )}
          </div>
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-cool-grey">#{result.rank}</span>
              <h3 id={`provider-${result.id}`} className="truncate text-base font-semibold text-navy">
                {result.provider_name}
              </h3>
              {result.provider_verified && (
                <Badge className="gap-1 bg-pale-blue text-brand-blue">
                  <BadgeCheck className="size-3.5" aria-hidden="true" />
                  Verified
                </Badge>
              )}
              {best && !expired && <Badge className="bg-pale-gold text-gold-deep">Best payout</Badge>}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-cool-grey">
              <span>{DELIVERY_METHOD_LABELS[result.delivery_method] ?? result.delivery_method}</span>
              <span aria-hidden="true">·</span>
              <span>Delivery: {formatDuration(result.estimated_delivery_minutes)}</span>
              <span aria-hidden="true">·</span>
              <Badge
                variant="outline"
                className={indicative ? "border-gold-deep/40 text-gold-deep" : "border-brand-blue/40 text-brand-blue"}
                title={indicative ? "An indicative rate is not a guaranteed offer" : "The provider states this rate is executable"}
              >
                {indicative ? "Indicative" : "Executable"}
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end lg:items-center">
          <div className="space-y-0.5 sm:text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-cool-grey">Recipient gets</p>
            <p className={cn("text-2xl font-semibold figures", expired ? "text-cool-grey line-through" : "text-navy")}>
              {formatMoney(result.net_payout, receiveCurrency)}
            </p>
            <p className="text-sm text-cool-grey figures">
              Rate {formatRate(result.exchange_rate)} · Fees {formatMoney(result.total_fees, sendCurrency)}
            </p>
          </div>
          {result.handoff_available ? (
            <HandoffButton
              resultId={result.id}
              rank={result.rank}
              providerName={result.provider_name}
              disabled={expired}
              onExpired={onExpired}
              campaign={campaign}
            />
          ) : (
            <p className="max-w-48 text-sm text-cool-grey">Reference rate — no provider to continue with.</p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className={cn("flex items-start gap-1.5 text-sm", expired ? "font-medium text-destructive" : "text-cool-grey")}>
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          {expired ? (
            <span>Expired — this quotation is no longer current</span>
          ) : (
            <span>
              Updated <time dateTime={result.last_updated}>{formatAge(result.last_updated, now)}</time>
              {" · "}valid until <time dateTime={result.valid_until}>{formatDateTime(result.valid_until)}</time>
            </span>
          )}
        </p>
        <button
          type="button"
          className="flex items-center gap-1 text-sm font-medium text-brand-blue hover:underline"
          aria-expanded={open}
          aria-controls={breakdownId}
          onClick={() => {
            if (!open) track("quotation_expanded", { rank: result.rank });
            setOpen(!open);
          }}
        >
          How this is calculated
          <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden="true" />
        </button>
      </div>

      {open && (
        <div id={breakdownId} className="mt-3 rounded-lg bg-muted/70 p-4">
          <dl className="divide-y divide-border">
            <Row label="You send" value={formatMoney(sendAmount, sendCurrency)} />
            <Row label="Fixed fee" value={formatMoney(result.fixed_fee, sendCurrency)} />
            <Row label="Variable fee" value={formatMoney(result.variable_fee, sendCurrency)} />
            <Row
              label="Spread / markup"
              value={result.spread_bps === null ? NOT_REPORTED : `${formatDecimal(String(result.spread_bps))} bps`}
              muted={result.spread_bps === null}
            />
            <Row label="Exchange rate used" value={`1 ${sendCurrency} = ${formatRate(result.exchange_rate)} ${receiveCurrency}`} />
            <Row label="Limits" value={limits} muted={limits === NOT_REPORTED} />
            <Row label="Estimated payout" value={formatMoney(result.net_payout, receiveCurrency)} />
          </dl>
          <p className="mt-3 flex gap-1.5 text-xs text-cool-grey">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Calculated by Days Rate from the provider&apos;s published rate and fees. Source: {result.rate_source}. The
            provider confirms the final amount.
          </p>
        </div>
      )}
    </article>
  );
}
