"use client";

import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { useNow } from "@/hooks/use-now";
import type { DirectoryRate } from "@/lib/api/types";
import { formatAge, formatDateTime, formatDecimal, formatRate, subtractDecimal } from "@/lib/format";
import { DELIVERY_METHOD_LABELS } from "@/lib/labels";
import { cn } from "@/lib/utils";

// Small screens: hide the header row and print each cell's label above it.
const CELL =
  "px-4 py-3 max-sm:p-0 max-sm:before:block max-sm:before:text-xs max-sm:before:font-normal max-sm:before:text-cool-grey max-sm:before:no-underline max-sm:before:content-[attr(data-label)]";

/** Fixed fee plus the percentage fee on a 1,000 transfer, exactly. */
export function feeOn1000(rate: Pick<DirectoryRate, "fixed_fee" | "variable_fee_bps">): string | null {
  const bps = rate.variable_fee_bps ?? 0;
  return subtractDecimal(rate.fixed_fee || "0", `-${Math.floor(bps / 10)}.${bps % 10}`);
}

export const isRateExpired = (rate: DirectoryRate, now: number) => new Date(rate.valid_until).getTime() <= now;

/**
 * Rates as the institution published them. No payout is calculated here:
 * that is the comparison engine's job, so the call to action is /compare.
 */
export function InstitutionRates({ rates, institutionName }: { rates: DirectoryRate[]; institutionName: string }) {
  const now = useNow();

  if (rates.length === 0) {
    return (
      <p className="rounded-xl border border-line bg-white p-6 text-sm text-cool-grey">
        {institutionName} has no current rates published right now. Rates older than their validity period are not shown.
      </p>
    );
  }

  const pairs = [...new Set(rates.map((r) => r.pair))];
  const defaultAmount = process.env.NEXT_PUBLIC_DEFAULT_SEND_AMOUNT ?? "1000";

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-white">
        {/* Below sm each row reflows into a labelled card, so freshness is never scrolled out of view. */}
        <table className="w-full text-sm max-sm:block">
          <caption className="sr-only">Current rates published by {institutionName}</caption>
          <thead className="border-b border-border bg-muted/50 text-left text-xs text-cool-grey max-sm:sr-only">
            <tr>
              <th scope="col" className="px-4 py-3 font-medium">Pair</th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Buy <span className="sr-only">(they pay you, per 1 unit of the first currency)</span>
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Sell <span className="sr-only">(you pay them, per 1 unit of the first currency)</span>
              </th>
              <th scope="col" className="px-4 py-3 text-right font-medium">
                Fee <span className="sr-only">on a transfer of 1,000 of the first currency</span>
                <span aria-hidden="true" className="block text-[10px] font-normal">on 1,000</span>
              </th>
              <th scope="col" className="px-4 py-3 font-medium">Where</th>
              <th scope="col" className="px-4 py-3 font-medium">Freshness</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border max-sm:block">
            {rates.map((rate) => {
              const expired = isRateExpired(rate, now);
              return (
                <tr key={rate.id} className={cn("max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4 max-sm:gap-y-2 max-sm:p-4", expired && "bg-muted/40 text-cool-grey")}>
                  <th scope="row" className="px-4 py-3 text-left font-semibold text-navy max-sm:col-span-2 max-sm:p-0">
                    {rate.pair}
                    <span
                      className={cn(
                        "ml-2 rounded-full border px-1.5 py-0.5 text-[11px] font-medium",
                        rate.quote_type === "EXECUTABLE" ? "border-brand-blue/30 text-brand-blue" : "border-gold-deep/40 text-gold-deep",
                      )}
                    >
                      {rate.quote_type === "EXECUTABLE" ? "Executable" : "Indicative"}
                    </span>
                  </th>
                  <td data-label="Buy" className={cn(CELL, "figures text-right max-sm:text-left", expired && "line-through")}>{rate.buy_rate ? formatRate(rate.buy_rate) : "—"}</td>
                  <td data-label="Sell" className={cn(CELL, "figures text-right max-sm:text-left", expired && "line-through")}>{rate.sell_rate ? formatRate(rate.sell_rate) : "—"}</td>
                  <td data-label="Fee on 1,000" className={cn(CELL, "figures text-right max-sm:text-left")}>
                    {(() => {
                      const fee = feeOn1000(rate);
                      return fee ? `${formatDecimal(fee, 2)} ${rate.pair.split("/")[0]}` : "—";
                    })()}
                  </td>
                  <td data-label="Where" className={CELL}>
                    {rate.branch ?? "All branches"}
                    <span className="block text-xs text-cool-grey">
                      {DELIVERY_METHOD_LABELS[rate.delivery_method as keyof typeof DELIVERY_METHOD_LABELS] ?? rate.delivery_method}
                    </span>
                  </td>
                  <td data-label="Freshness" className={cn(CELL, "text-xs")}>
                    {expired ? (
                      <span className="font-medium text-destructive">Expired — no longer current</span>
                    ) : (
                      <span className="flex items-start gap-1 text-cool-grey">
                        <Clock className="mt-px size-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Updated <time dateTime={rate.rate_timestamp}>{formatAge(rate.rate_timestamp, now)}</time>
                          <br />
                          valid until <time dateTime={rate.valid_until}>{formatDateTime(rate.valid_until)}</time>
                        </span>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-cool-grey">
        Buy is what the institution pays you for 1 unit of the first currency; sell is what you pay them. The fee is the fixed fee plus the
        percentage fee on a 1,000 transfer. To see what you would receive after fees, compare providers.
      </p>
      <div className="flex flex-wrap gap-2">
        {pairs.map((pair) => {
          const [from, to] = pair.split("/");
          return (
            <Link
              key={pair}
              href={`/compare?amount=${encodeURIComponent(defaultAmount)}&from=${from}&to=${to}`}
              className={buttonVariants({ variant: "outline" })}
            >
              Compare {from} → {to}
              <ArrowRight aria-hidden="true" />
            </Link>
          );
        })}
      </div>
    </div>
  );
}
