import type { TickerItem } from "@/lib/server-data";
import { formatAge, formatRate } from "@/lib/format";

/**
 * Thin dark strip: the best current provider rate per pair and how the
 * daily provider average moved since the day before. The movement shows
 * only when both days had enough providers; otherwise no arrow at all.
 */
export function MarketTicker({ items }: { items: TickerItem[] }) {
  const newest = items.reduce<string | null>((a, i) => (i.best && (!a || i.best.quote.rate_timestamp > a) ? i.best.quote.rate_timestamp : a), null);
  return (
    <section aria-labelledby="ticker-heading" className="bg-[#050f22] text-white/80">
      <h2 id="ticker-heading" className="sr-only">
        Best current provider rates
      </h2>
      <div className="container-page no-scrollbar flex items-center gap-7 overflow-x-auto whitespace-nowrap py-2 text-[13px]">
        <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-gold">Indicative</span>
        <ul className="flex items-center gap-7">
          {items.map(({ pair, best, change }) => {
            const n = change ? Number(change) : 0;
            return (
              <li key={pair} className="flex items-baseline gap-2">
                <span>{pair}</span>
                {best ? (
                  <>
                    <span className="figures font-semibold text-white">{formatRate(best.rate)}</span>
                    {change !== null && (
                      <span className={`figures text-[11px] ${n > 0 ? "text-[#4ade80]" : n < 0 ? "text-[#f87171]" : "text-white/50"}`} title="Daily provider average, change from the day before">
                        <span aria-hidden="true">{n > 0 ? "▲ " : n < 0 ? "▼ " : ""}</span>
                        {n > 0 ? "+" : ""}
                        {change}%<span className="sr-only"> daily average since the day before</span>
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-white/50">No current rate</span>
                )}
              </li>
            );
          })}
        </ul>
        {newest && (
          <span className="ml-auto shrink-0 pl-4 text-[11px] text-white/50">
            Updated <time dateTime={newest}>{formatAge(newest)}</time>
          </span>
        )}
      </div>
    </section>
  );
}
