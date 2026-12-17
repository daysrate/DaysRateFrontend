"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, RefreshCw, SearchX, WifiOff } from "lucide-react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { track } from "@/lib/analytics";
import { ApiError } from "@/lib/api/client";
import { searchComparison } from "@/lib/api/endpoints";
import { SORT_OPTIONS, type ComparisonQuery, type ExclusionCode, type SortOption } from "@/lib/api/types";
import { formatDateTime, formatMoney } from "@/lib/format";
import { DELIVERY_METHOD_LABELS, EXCLUSION_LABELS, SORT_LABELS } from "@/lib/labels";
import { toComparisonRequest, toQueryString, type CompareSearch } from "@/lib/search-params";
import { useNow } from "@/hooks/use-now";
import { isExpired, ResultCard } from "./result-card";

type Filters = { verifiedOnly: boolean; executableOnly: boolean; hideExpired: boolean };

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
    <div role="status" className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-white px-6 py-12 text-center">
      <Icon className="size-8 text-cool-grey" />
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
  const [filters, setFilters] = useState<Filters>({ verifiedOnly: false, executableOnly: false, hideExpired: false });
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
    return data.results.filter(
      (r) =>
        (!filters.verifiedOnly || r.provider_verified) &&
        (!filters.executableOnly || r.quote_type === "EXECUTABLE") &&
        (!filters.hideExpired || !isExpired(r, now)),
    );
  }, [data, filters, now]);

  const anyExpired = data?.results.some((r) => isExpired(r, now)) ?? false;

  const setSort = (sort: SortOption) => {
    track("comparison_filter_used", { filter: "sort", value: sort });
    router.replace(`${pathname}?${toQueryString({ ...search, sort })}`, { scroll: false });
  };

  const toggle = (key: keyof Filters) => {
    track("comparison_filter_used", { filter: key, value: String(!filters[key]) });
    setFilters((f) => ({ ...f, [key]: !f[key] }));
  };

  const refresh = () => {
    setExpiredNotice(false);
    query.refetch();
  };

  return (
    <section aria-labelledby="results-heading" className="space-y-5">
      <div className="flex flex-col gap-4 rounded-xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 id="results-heading" className="text-xl font-semibold text-navy">
            {formatMoney(search.amount, search.from)} → {search.to}
          </h1>
          <p className="text-sm text-cool-grey">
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
        <div className="flex items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="sort" className="text-xs font-medium text-cool-grey">
              Sort by
            </label>
            <NativeSelect id="sort" value={search.sort} onChange={(e) => setSort(e.target.value as SortOption)} className="h-10 text-sm">
              {SORT_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABELS[s]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <Button variant="outline" className="h-10" onClick={refresh} disabled={query.isFetching}>
            <RefreshCw className={query.isFetching ? "animate-spin" : undefined} aria-hidden="true" />
            Refresh
          </Button>
        </div>
      </div>

      <fieldset className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink">
        <legend className="sr-only">Filter results</legend>
        {(
          [
            ["verifiedOnly", "Verified providers only"],
            ["executableOnly", "Executable quotes only"],
            ["hideExpired", "Hide expired quotes"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" className="size-4 accent-brand-blue" checked={filters[key]} onChange={() => toggle(key)} />
            {label}
          </label>
        ))}
      </fieldset>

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
        <div className="space-y-3" aria-busy="true" aria-label="Loading comparison">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-36 rounded-xl" />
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
                : "No results are shown rather than risk showing out-of-date rates."}
          </StatePanel>
        ) : (
          <StatePanel icon={WifiOff} title="We couldn't reach Days Rate" action={<Button onClick={refresh}>Try again</Button>}>
            Check your connection and try again.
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
            <Button variant="outline" onClick={() => setFilters({ verifiedOnly: false, executableOnly: false, hideExpired: false })}>
              Clear filters
            </Button>
          }
        />
      )}

      {data && visible.length > 0 && (
        <>
          <p className="text-sm text-cool-grey">
            {visible.length} of {data.results.length} {data.results.length === 1 ? "quotation" : "quotations"}, ranked by Days Rate by{" "}
            {SORT_LABELS[data.sort_by].toLowerCase()}.
          </p>
          <ol className="space-y-3">
            {visible.map((result) => (
              <li key={result.id}>
                <ResultCard
                  result={result}
                  sendCurrency={data.send_currency}
                  receiveCurrency={data.receive_currency}
                  sendAmount={data.send_amount}
                  now={now}
                  best={result.rank === 1 && data.sort_by === "net_payout"}
                  onExpired={() => setExpiredNotice(true)}
                  campaign={search.campaign}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}
