import type { TickerItem } from "@/lib/server-data";
import { formatAge, formatRate } from "@/lib/format";

/**
 * Latest published rate per pair. No movement arrows: the backend doesn't
 * supply a comparable previous value yet, and a direction must never be
 * invented.
 */
export function MarketTicker({ items }: { items: TickerItem[] }) {
  return (
    <section aria-labelledby="ticker-heading" className="border-y border-border bg-pale-blue/60">
      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6">
        <h2 id="ticker-heading" className="sr-only">
          Latest published rates
        </h2>
        <ul className="flex snap-x gap-3 overflow-x-auto pb-1">
          {items.map(({ pair, quotation }) => {
            const rate = quotation ? (quotation.sell_rate ?? quotation.mid_rate ?? quotation.buy_rate) : null;
            return (
              <li key={pair} className="min-w-52 snap-start rounded-lg border border-border bg-white px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm font-semibold text-navy">{pair}</span>
                  {quotation && (
                    <span className={quotation.quote_type === "INDICATIVE" ? "text-xs text-gold-deep" : "text-xs text-brand-blue"}>
                      {quotation.quote_type === "INDICATIVE" ? "Indicative" : "Executable"}
                    </span>
                  )}
                </div>
                {quotation && rate ? (
                  <>
                    <p className="mt-1 text-lg font-semibold text-ink figures">{formatRate(rate)}</p>
                    <p className="truncate text-xs text-cool-grey">
                      {quotation.source_name} · <time dateTime={quotation.rate_timestamp}>{formatAge(quotation.rate_timestamp)}</time>
                    </p>
                  </>
                ) : (
                  <p className="mt-1 text-sm text-cool-grey">No current rate published</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
