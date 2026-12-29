"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ChevronDown, RefreshCw, SearchX, SlidersHorizontal, WifiOff } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { track } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { searchComparison } from "@/lib/api/endpoints";
import type { ComparisonQuery, ComparisonResult, DeliveryMethod, ExclusionCode, SortOption } from "@/lib/api/types";
import { formatDateTime, formatMoney, subtractDecimal } from "@/lib/format";
import { DELIVERY_METHOD_LABELS, EXCLUSION_LABELS, SORT_LABELS } from "@/lib/labels";
import { toComparisonRequest, toQueryString, type CompareSearch } from "@/lib/search-params";
import { useNow } from "@/hooks/use-now";
import { cn } from "@/lib/utils";
import { isExpired, RESULT_COLUMNS, ResultCard } from "./result-card";

type Filters = {
  verifiedOnly: boolean;
  executableOnly: boolean;
  hideExpired: boolean;
  methods: DeliveryMethod[];
  types: string[];
  /** Longest acceptable delivery time in minutes; null = any. */
  within: number | null;
};

const NO_FILTERS: Filters = { verifiedOnly: false, executableOnly: false, hideExpired: false, methods: [], types: [], within: null };

const SORT_TABS: [SortOption, string][] = [
  ["net_payout", "Best payout"],
  ["total_fees", "Lowest fees"],
  ["delivery_time", "Fastest"],
];

const WITHIN: [number | null, string][] = [
  [60, "1 hour"],
  [1440, "Same day"],
  [null, "Any time"],
];

function matches(r: ComparisonResult, f: Filters, now: number) {
  return (
    (!f.verifiedOnly || r.provider_verified) &&
    (!f.executableOnly || r.quote_type === "EXECUTABLE") &&
    (!f.hideExpired || !isExpired(r, now)) &&
    (f.methods.length === 0 || f.methods.includes(r.delivery_method)) &&
    (f.types.length === 0 || (r.institution?.type_label !== undefined && f.types.includes(r.institution.type_label))) &&
    (f.within === null || (r.estimated_delivery_minutes !== null && r.estimated_delivery_minutes <= f.within))
  );
}

function leftOutSentence(summary: ComparisonQuery["excluded_summary"]) {
  const entries = (Object.entries(summary ?? {}) as [ExclusionCode, number][]).filter(([, n]) => n > 0);
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  if (total === 0) return null;
  return { total, entries };
}

function FilterGroup({ legend, children }: { legend: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2 border-t border-line pt-4 first:border-t-0 first:pt-0">
      <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-cool-grey">{legend}</legend>
      {children}
    </fieldset>
  );
}

function Check({ label, checked, onChange, type = "checkbox", name }: { label: string; checked: boolean; onChange: () => void; type?: "checkbox" | "radio"; name?: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink">
      <input type={type} name={name} className="size-4 accent-brand-blue" checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

function StatePanel({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white px-6 py-12 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-surface text-navy">
        <Icon className="size-5" />
      </span>
      <h2 className="text-lg font-semibold text-navy">{title}</h2>
      {children && <div className="max-w-lg text-sm text-cool-grey">{children}</div>}
      {action}
    </div>
  );
}

export function describeEmpty(data: ComparisonQuery): { title: string; body: string } {
  if (!data.pair_supported) {
    return {
      title: `We don't compare ${data.send_currency} to ${data.receive_currency} yet`,
      body: "No provider on Days Rate publishes this corridor. Try another currency pair.",
    };
  }
  const entries = Object.entries(data.excluded_summary ?? {}) as [ExclusionCode, number][];
  const total = entries.reduce((sum, [, n]) => sum + n, 0);
  if (total === 0) {
    return { title: "No providers available", body: "No provider currently publishes rates for this corridor." };
  }
  if (entries.length === 1 && entries[0][0] === "stale") {
    return {
      title: "No current rates right now",
      body: "Every rate we hold for this corridor is out of date, so none are shown as current. Please try again later.",
    };
  }
  const reasons = entries.map(([code, n]) => `${n} ${n === 1 ? "provider" : "providers"}: ${EXCLUSION_LABELS[code] ?? code}`);
  return { title: "No providers match this search", body: `Left out — ${reasons.join("; ")}.` };
}

export function ComparisonResults({ search }: { search: CompareSearch }) {
  const router = useRouter();
  const pathname = usePathname();
  const now = useNow();
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showLeftOut, setShowLeftOut] = useState(false);
  const [expiredNotice, setExpiredNotice] = useState(false);

  const query = useQuery({
    queryKey: ["comparison", toQueryString(search)],
    queryFn: () => searchComparison(toComparisonRequest(search)),
    // A search is a timestamped snapshot: refresh only when the user asks.
    staleTime: Infinity,
    gcTime: 0,
  });

  const data = query.data;
  useEffect(() => {
    if (data) {
      track("comparison_viewed", { pair: data.pair, result_count: data.results.length, pair_supported: data.pair_supported });
    }
  }, [data]);

  const visible = useMemo(() => {
    if (!data) return [];
    return data.results.filter((r) => matches(r, filters, now));
  }, [data, filters, now]);

  const anyExpired = data?.results.some((r) => isExpired(r, now)) ?? false;

  // The highest payout among quotations still current, worked out exactly
  // on the backend's decimal strings; the "vs best" figures hang off it.
  const bestResult = useMemo(() => {
    const live = data?.results.filter((r) => !isExpired(r, now)) ?? [];
    return live.reduce<(typeof live)[number] | null>((top, r) => {
      if (!top) return r;
      const d = subtractDecimal(r.net_payout, top.net_payout);
      return d !== null && !d.startsWith("-") && /[1-9]/.test(d) ? r : top;
    }, null);
  }, [data, now]);

  const setSort = (sort: SortOption) => {
    track("comparison_filter_used", { filter: "sort", value: sort });
    router.replace(`${pathname}?${toQueryString({ ...search, sort })}`, { scroll: false });
  };

  const toggle = (key: "verifiedOnly" | "executableOnly" | "hideExpired") => {
    track("comparison_filter_used", { filter: key, value: String(!filters[key]) });
    setFilters((f) => ({ ...f, [key]: !f[key] }));
  };
  const toggleIn = <K extends "methods" | "types">(key: K, value: Filters[K][number]) => {
    track("comparison_filter_used", { filter: key, value: String(value) });
    setFilters((f) => {
      const list = f[key] as string[];
      return { ...f, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] };
    });
  };

  const methodsOffered = useMemo(() => [...new Set(data?.results.map((r) => r.delivery_method) ?? [])], [data]);
  const typesOffered = useMemo(
    () => [...new Set(data?.results.map((r) => r.institution?.type_label).filter((t): t is string => Boolean(t)) ?? [])].sort(),
    [data],
  );
  const leftOut = data ? leftOutSentence(data.excluded_summary) : null;
  const filtersOn =
    filters.verifiedOnly || filters.executableOnly || filters.hideExpired || filters.methods.length > 0 || filters.types.length > 0 || filters.within !== null;
  // The side panel follows the chosen row, else the best payout.

  const refresh = () => {
    setExpiredNotice(false);
    query.refetch();
  };

  const filterPanel = data && data.results.length > 0 && (
    <div className="space-y-4 rounded-xl border border-line bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-navy">Filters</p>
        {filtersOn && (
          <button type="button" className="text-xs font-semibold text-brand-blue hover:underline" onClick={() => setFilters(NO_FILTERS)}>
            Clear
          </button>
        )}
      </div>
      {methodsOffered.length > 1 && (
        <FilterGroup legend="Delivery">
          {methodsOffered.map((m) => (
            <Check key={m} label={DELIVERY_METHOD_LABELS[m] ?? m} checked={filters.methods.includes(m)} onChange={() => toggleIn("methods", m)} />
          ))}
        </FilterGroup>
      )}
      {typesOffered.length > 1 && (
        <FilterGroup legend="Provider type">
          {typesOffered.map((t) => (
            <Check key={t} label={t} checked={filters.types.includes(t)} onChange={() => toggleIn("types", t)} />
          ))}
        </FilterGroup>
      )}
      <FilterGroup legend="Arrives within">
        {WITHIN.map(([mins, label]) => (
          <Check
            key={label}
            type="radio"
            name="within"
            label={label}
            checked={filters.within === mins}
            onChange={() => {
              track("comparison_filter_used", { filter: "within", value: String(mins) });
              setFilters((f) => ({ ...f, within: mins }));
            }}
          />
        ))}
      </FilterGroup>
      <FilterGroup legend="Quote">
        <Check label="Verified providers only" checked={filters.verifiedOnly} onChange={() => toggle("verifiedOnly")} />
        <Check label="Executable quotes only" checked={filters.executableOnly} onChange={() => toggle("executableOnly")} />
        <Check label="Hide expired quotes" checked={filters.hideExpired} onChange={() => toggle("hideExpired")} />
      </FilterGroup>
    </div>
  );

  const hasRows = Boolean(data && data.results.length > 0);

  return (
    <div className={cn("grid gap-6", hasRows && "lg:grid-cols-[200px_minmax(0,1fr)]")}>
      {hasRows && (
        <aside aria-label="Filters" className="lg:order-none">
          <Button variant="outline" className="w-full justify-between bg-white lg:hidden" aria-expanded={showFilters} onClick={() => setShowFilters((v) => !v)}>
            <span className="flex items-center gap-2">
              <SlidersHorizontal aria-hidden="true" />
              Filters{filtersOn ? " (on)" : ""}
            </span>
            <ChevronDown className={cn("transition-transform", showFilters && "rotate-180")} aria-hidden="true" />
          </Button>
          <div className={cn("mt-3 lg:mt-0 lg:block", showFilters ? "block" : "hidden")}>{filterPanel}</div>
        </aside>
      )}

      <section aria-labelledby="results-heading" className="min-w-0 space-y-4">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 id="results-heading" className="text-2xl font-semibold tracking-tight text-navy">
              {data && data.results.length > 0 && (
                <>
                  {data.results.length} {data.results.length === 1 ? "provider" : "providers"} for{" "}
                </>
              )}
              <span className="figures">{formatMoney(search.amount, search.from)}</span> <span className="text-cool-grey">→</span> {search.to}
            </h1>
            <p className="text-sm text-cool-grey">
              Ranked by what your recipient gets after fees.
              {leftOut && data && data.results.length > 0 && (
                <>
                  {" "}
                  {leftOut.total} {leftOut.total === 1 ? "provider" : "providers"} left out
                  {leftOut.entries.length === 1 ? `: ${EXCLUSION_LABELS[leftOut.entries[0][0]] ?? leftOut.entries[0][0]}.` : "."}
                </>
              )}
            </p>
            <p className="text-xs text-cool-grey">
              {[
                search.sendCountry && `from ${search.sendCountry}`,
                search.receiveCountry && `to ${search.receiveCountry}`,
                search.method ? DELIVERY_METHOD_LABELS[search.method] : "any delivery method",
              ]
                .filter(Boolean)
                .join(" · ")}
              {data && (
                <>
                  {" · "}searched <time dateTime={data.created_at}>{formatDateTime(data.created_at)}</time>
                </>
              )}
            </p>
          </div>
          <Button variant="outline" className="h-9 self-start bg-white sm:self-auto" onClick={refresh} disabled={query.isFetching}>
            <RefreshCw className={query.isFetching ? "animate-spin" : undefined} aria-hidden="true" />
            Refresh
          </Button>
        </div>

        <div role="group" aria-label="Sort by" className="inline-flex rounded-lg border border-line bg-white p-1 text-sm">
          {SORT_TABS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={search.sort === value}
              onClick={() => search.sort !== value && setSort(value)}
              className={cn(
                "rounded-md px-3.5 py-1.5 font-medium transition-colors",
                search.sort === value ? "bg-navy text-white" : "text-cool-grey hover:text-navy",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {(anyExpired || expiredNotice) && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-deep/30 bg-pale-gold px-4 py-3 text-sm text-ink">
            <span className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-gold-deep" aria-hidden="true" />
              Some quotations have expired since you searched.
            </span>
            <Button size="sm" variant="outline" onClick={refresh}>
              Refresh results
            </Button>
          </div>
        )}

        {query.isPending && (
          <div className="overflow-hidden rounded-xl border border-line bg-white" aria-busy="true" aria-label="Loading comparison">
            <p className="border-b border-line px-5 py-3 text-sm text-cool-grey">
              Checking providers for <span className="figures">{formatMoney(search.amount, search.from)}</span> → {search.to}…
            </p>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-4 border-b border-line px-5 py-5 last:border-0">
                <Skeleton className="size-10 rounded-lg" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="ml-auto h-5 w-32" />
              </div>
            ))}
          </div>
        )}

        {query.isError &&
          (query.error instanceof ApiError ? (
            <StatePanel
              icon={AlertTriangle}
              title={query.error.status === 429 ? "Too many searches" : "The comparison service had a problem"}
              action={<Button onClick={refresh}>Try again</Button>}
            >
              {query.error.status === 429
                ? "Please wait a moment before searching again."
                : query.error.status === 404
                  ? "One of the selected currencies isn't available."
                  : "This is on our side, not yours. No results are shown rather than risk showing out-of-date rates."}
            </StatePanel>
          ) : (
            <StatePanel icon={WifiOff} title="We couldn't reach Days Rate" action={<Button onClick={refresh}>Try again</Button>}>
              Check your connection and try again. Your search is kept.
            </StatePanel>
          ))}

        {data && data.results.length === 0 && (
          <StatePanel
            icon={SearchX}
            title={describeEmpty(data).title}
            action={data.pair_supported ? <Button variant="outline" onClick={refresh}>Search again</Button> : undefined}
          >
            {describeEmpty(data).body}
          </StatePanel>
        )}

        {data && data.results.length > 0 && visible.length === 0 && (
          <StatePanel
            icon={SearchX}
            title="No results match your filters"
            action={
              <Button variant="outline" onClick={() => setFilters(NO_FILTERS)}>
                Clear filters
              </Button>
            }
          />
        )}

        {data && visible.length > 0 && (
          <>
            <div className="overflow-hidden rounded-xl border border-line bg-white">
              <div
                aria-hidden="true"
                className={cn(
                  "hidden gap-x-4 border-b border-line bg-[#f7f9fc] px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-cool-grey lg:grid",
                  RESULT_COLUMNS,
                )}
              >
                <span className="pl-9">Provider</span>
                <span>Recipient gets</span>
                <span>Rate</span>
                <span>Fees</span>
                <span>Arrives</span>
                <span />
              </div>
              <ol className="divide-y divide-line">
                {visible.map((result) => (
                  <li key={result.id}>
                    <ResultCard
                      result={result}
                      sendCurrency={data.send_currency}
                      receiveCurrency={data.receive_currency}
                      sendAmount={data.send_amount}
                      now={now}
                      best={result.rank === 1 && data.sort_by === "net_payout"}
                      bestPayout={bestResult?.net_payout ?? null}
                      onExpired={() => setExpiredNotice(true)}
                      campaign={search.campaign}
                      selected={selectedId === result.id}
                      onSelect={() => setSelectedId((id) => (id === result.id ? null : result.id))}
                    />
                  </li>
                ))}
              </ol>
              {leftOut && (
                <div className="border-t border-line bg-[#fbfcfe] px-5 py-3 text-sm">
                  <button
                    type="button"
                    className="flex items-center gap-1.5 font-medium text-ink hover:text-navy"
                    aria-expanded={showLeftOut}
                    onClick={() => setShowLeftOut((v) => !v)}
                  >
                    <ChevronDown className={cn("size-4 transition-transform", showLeftOut && "rotate-180")} aria-hidden="true" />
                    {leftOut.total} {leftOut.total === 1 ? "provider" : "providers"} left out of this comparison
                  </button>
                  {showLeftOut && (
                    <ul className="mt-2 space-y-1 pl-6 text-cool-grey">
                      {leftOut.entries.map(([code, n]) => (
                        <li key={code}>
                          <span className="figures font-semibold text-ink">{n}</span> — {EXCLUSION_LABELS[code] ?? code}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
            <p className="text-xs leading-relaxed text-cool-grey">
              {visible.length} of {data.results.length} {data.results.length === 1 ? "quotation" : "quotations"}, ranked by Days Rate by{" "}
              {SORT_LABELS[data.sort_by].toLowerCase()}. Days Rate may earn a fee from providers when you click through. Paid placements are labelled
              &ldquo;Sponsored&rdquo; and never change how quotations are ranked.
            </p>
          </>
        )}
      </section>

    </div>
  );
}
