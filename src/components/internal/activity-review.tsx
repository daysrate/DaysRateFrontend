"use client";

import { useEffect, useState } from "react";

import { NativeSelect } from "@/components/calculator/native-select";
import { FormError } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Entry = {
  id: number; created_at: string; actor_email: string; actor_role: string; category: string; action: string;
  target_type: string; target_id: string; institution: number | null; changes: Record<string, unknown>;
};
type Page = { count: number; next: string | null; previous: string | null; results: Entry[] };
type Summary = { days: number; total: number; staff_actions: number; by_category: Record<string, number>; watch: Record<string, number> };

const CATEGORIES = ["AUTH", "ADMIN", "INSTITUTION", "COMPLIANCE", "RATE", "SYSTEM"];
const WATCH_LABELS: Record<string, string> = {
  "auth.mfa_failed": "Failed two-step codes",
  "mfa.recovery_code_used": "Recovery codes used",
  "mfa.disabled": "Two-step turned off",
  "mfa.recovery_codes_regenerated": "Recovery codes reset",
  "user.banned": "Accounts banned",
};

async function get<T>(params: URLSearchParams): Promise<{ ok: true; data: T } | { ok: false; status: number; message: string }> {
  try {
    const r = await fetch(`/api/internal/audit?${params}`, { headers: { Accept: "application/json" } });
    const data = await r.json().catch(() => ({}));
    if (r.status === 401) window.location.assign("/api/auth/refresh?next=/internal/activity");
    if (!r.ok) {
      const message = r.status === 403 ? "You don't have access to the activity log." : String((data as { detail?: string }).detail ?? "Couldn't load the activity log.");
      return { ok: false, status: r.status, message };
    }
    return { ok: true, data: data as T };
  } catch {
    return { ok: false, status: 0, message: "We couldn't reach Days Rate. Check your connection." };
  }
}

export function ActivityReview() {
  const [filters, setFilters] = useState({ category: "", action: "", actor: "", since: "", until: "" });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Page | null>(null);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    (async () => {
      setLoading(true);
      const q = new URLSearchParams({ page: String(page), page_size: "25" });
      for (const [k, v] of Object.entries(applied)) if (v) q.set(k, v);
      const r = await get<Page>(q);
      if (!live) return;
      setLoading(false);
      if (r.ok) {
        setData(r.data);
        setError(null);
      } else setError(r.message);
    })();
    return () => {
      live = false;
    };
  }, [applied, page]);

  useEffect(() => {
    void get<Summary>(new URLSearchParams({ view: "summary", days: "7" })).then((r) => r.ok && setSummary(r.data));
  }, []);

  const set = (k: keyof typeof filters) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setFilters((f) => ({ ...f, [k]: e.target.value }));
  const lastPage = data ? Math.max(1, Math.ceil(data.count / 25)) : 1;

  return (
    <div className="space-y-6">
      {summary && (
        <section aria-label="Last 7 days" className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Tile label="Actions, last 7 days" value={summary.total} />
          <Tile label="By staff" value={summary.staff_actions} />
          {Object.entries(WATCH_LABELS).map(([key, label]) => (
            <Tile key={key} label={label} value={summary.watch[key] ?? 0} alert={(summary.watch[key] ?? 0) > 0 && key !== "user.banned"} />
          ))}
        </section>
      )}

      <form
        aria-label="Filter activity"
        className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setApplied(filters);
        }}
      >
        <label className="space-y-1 text-sm">
          <span className="font-medium text-ink">Category</span>
          <NativeSelect value={filters.category} onChange={set("category")} className="h-10">
            <option value="">All</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </NativeSelect>
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-ink">Action starts with</span>
          <Input value={filters.action} onChange={set("action")} placeholder="institution." className="h-10" />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-ink">Who (email or id)</span>
          <Input value={filters.actor} onChange={set("actor")} className="h-10" />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-ink">From</span>
          <Input type="date" value={filters.since} onChange={set("since")} className="h-10" />
        </label>
        <label className="space-y-1 text-sm">
          <span className="font-medium text-ink">To</span>
          <Input type="date" value={filters.until} onChange={set("until")} className="h-10" />
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
          <Button type="submit">Apply filters</Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const blank = { category: "", action: "", actor: "", since: "", until: "" };
              setFilters(blank);
              setPage(1);
              setApplied(blank);
            }}
          >
            Clear
          </Button>
        </div>
      </form>

      {error && <FormError>{error}</FormError>}
      {loading && !data && <p className="text-sm text-cool-grey">Loading…</p>}
      {data && (
        <section aria-label="Activity" className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted text-xs uppercase text-cool-grey">
              <tr>
                <th className="px-3 py-2">When</th><th className="px-3">Who</th><th className="px-3">Action</th><th className="px-3">Target</th><th className="px-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.results.length === 0 && (
                <tr><td colSpan={5} className="px-3 py-6 text-center text-cool-grey">Nothing matches those filters.</td></tr>
              )}
              {data.results.map((e) => (
                <tr key={e.id} className="align-top">
                  <td className="whitespace-nowrap px-3 py-2">{new Date(e.created_at).toLocaleString()}</td>
                  <td className="px-3 py-2">{e.actor_email || "System"}<div className="text-xs text-cool-grey">{e.actor_role}</div></td>
                  <td className="px-3 py-2"><code className="text-xs">{e.action}</code><div className="text-xs text-cool-grey">{e.category}</div></td>
                  <td className="px-3 py-2">{e.target_type ? `${e.target_type} #${e.target_id}` : "—"}{e.institution ? <div className="text-xs text-cool-grey">Institution #{e.institution}</div> : null}</td>
                  <td className="px-3 py-2 text-xs text-ink">{Object.keys(e.changes).length ? <code className="break-all">{JSON.stringify(e.changes)}</code> : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {data && data.count > 25 && (
        <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
          <span>Page {page} of {lastPage}</span>
          <Button variant="outline" disabled={!data.next} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </nav>
      )}
    </div>
  );
}

function Tile({ label, value, alert }: { label: string; value: number; alert?: boolean }) {
  return (
    <div className={`rounded-xl border p-3 ${alert ? "border-gold-deep bg-pale-gold" : "border-border bg-white"}`}>
      <p className="text-2xl font-semibold text-navy">{value}</p>
      <p className="text-xs text-cool-grey">{label}</p>
    </div>
  );
}
