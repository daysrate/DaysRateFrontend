"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { internal, PortalError } from "@/lib/portal/api";
import type { DataRights, MarketDashboard, Page, QualityAlert } from "@/lib/internal/types";
import { Card, Notice, Pill } from "@/components/portal/parts";
import { useStaffRoles, day, rowsOf, when } from "./use-internal";

const field = "rounded-lg border border-border bg-white px-3 py-2 text-sm";
const errMsg = (e: unknown) => (e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
const num = (v: unknown) => (typeof v === "number" || typeof v === "string" ? String(v) : "not enough data");
const label = (s: string) => s.replace(/_/g, " ").toLowerCase();

function Tile({ name, value, hint }: { name: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-border p-4">
      <p className="text-xs uppercase tracking-wide text-cool-grey">{name}</p>
      <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
      {hint && <p className="mt-1 text-xs text-cool-grey">{hint}</p>}
    </div>
  );
}

export function Dashboard() {
  const q = useQuery({ queryKey: ["market-dashboard"], queryFn: () => internal<MarketDashboard>("GET", "platform-admin/market/dashboard") });
  if (q.error) return <Notice tone="bad">{q.error.message}</Notice>;
  if (q.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  const d = q.data;
  const total = d.totals.quotes_used + d.totals.quotes_excluded;
  return (
    <div className="space-y-6">
      <Notice>Figures come only from stored quotations. A value shown as &quot;not enough data&quot; could not be worked out; it is never filled in with zero.</Notice>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Tile name="Quotes used" value={d.totals.quotes_used.toLocaleString("en-GB")} hint={total ? `${Math.round((d.totals.quotes_excluded * 100) / total)}% excluded` : "No quotes in this period"} />
        <Tile name="Providers" value={String(d.totals.providers)} hint={`${d.totals.sources} sources`} />
        <Tile name="Latest rate" value={d.totals.latest_rate_at ? when(d.totals.latest_rate_at) : "none yet"} />
        <Tile name="Open quality alerts" value={String(d.open_alerts.total)} />
      </div>
      <Card title="Why quotes were excluded">
        {Object.keys(d.totals.exclusions).length ? (
          <ul className="grid gap-1 text-sm sm:grid-cols-2">{Object.entries(d.totals.exclusions).map(([k, n]) => <li key={k} className="flex justify-between border-b border-border py-1"><span>{label(k)}</span><span>{n}</span></li>)}</ul>
        ) : <p className="text-sm text-cool-grey">No quotes were excluded.</p>}
      </Card>
      <Card title="Pairs">
        {d.pairs.length ? (
          <div className="overflow-x-auto"><table className="w-full text-left text-sm">
            <thead><tr className="text-cool-grey"><th className="py-2 pr-4 font-medium">Pair</th><th className="pr-4 font-medium">Average</th><th className="pr-4 font-medium">Change</th><th className="pr-4 font-medium">Days with data</th><th className="pr-4 font-medium">Providers (max)</th></tr></thead>
            <tbody>{d.pairs.map((p) => (
              <tr key={p.pair} className="border-t border-border"><td className="py-2 pr-4">{p.pair}</td><td className="pr-4">{num(p.summary.period_average)}</td><td className="pr-4">{p.summary.change_pct == null ? "not enough data" : `${p.summary.change_pct}%`}</td><td className="pr-4">{num(p.summary.days_ok)} of {num(p.summary.days_total)}</td><td className="pr-4">{num(p.summary.providers_max)}</td></tr>
            ))}</tbody></table></div>
        ) : <p className="text-sm text-cool-grey">No active pairs.</p>}
      </Card>
      <Card title="Coverage by country">
        {d.coverage.length ? <ul className="grid gap-1 text-sm sm:grid-cols-2">{d.coverage.map((c) => <li key={c.country} className="flex justify-between border-b border-border py-1"><span>{c.country_name}</span><span>{c.providers} providers, {c.quotes} quotes</span></li>)}</ul> : <p className="text-sm text-cool-grey">No coverage yet.</p>}
      </Card>
    </div>
  );
}

export function QualityAlerts() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("OPEN");
  const [resolution, setResolution] = useState<Record<number, string>>({});
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ["quality-alerts", status], queryFn: async () => rowsOf(await internal<Page<QualityAlert>>("GET", `platform-admin/market/quality-alerts${status ? `?status=${status}` : ""}`)) });

  async function resolve(a: QualityAlert) {
    setError(null);
    if (!(resolution[a.id] ?? "").trim()) return setError("Say what was done about it.");
    try {
      await internal("POST", `platform-admin/market/quality-alerts/${a.id}/resolve`, { resolution: resolution[a.id] });
      await qc.invalidateQueries({ queryKey: ["quality-alerts"] });
      await qc.invalidateQueries({ queryKey: ["market-dashboard"] });
    } catch (e) {
      setError(errMsg(e));
    }
  }

  return (
    <Card title="Data quality alerts">
      <label className="mb-3 inline-flex items-center gap-2 text-sm">Show
        <select aria-label="Alert status" className={field} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="OPEN">Open</option><option value="RESOLVED">Resolved</option><option value="">All</option>
        </select>
      </label>
      {error && <div className="mb-3"><Notice tone="bad">{error}</Notice></div>}
      {q.error ? <Notice tone="bad">{q.error.message}</Notice> : q.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : !q.data.length ? <p className="text-sm text-cool-grey">No alerts.</p> : (
        <ul className="divide-y divide-border">
          {q.data.map((a) => (
            <li key={a.id} className="space-y-2 py-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-navy">{label(a.kind)}: {a.source_name}{a.pair ? `, ${a.pair}` : ""}{a.date ? `, ${day(a.date)}` : ""}</p>
                <Pill tone={a.status === "OPEN" ? "warn" : "good"}>{a.status === "OPEN" ? "Open" : "Resolved"}</Pill>
              </div>
              {typeof a.detail === "string" ? <p className="text-cool-grey">{a.detail}</p> : null}
              {a.status === "RESOLVED" ? <p className="text-cool-grey">Resolution: {a.resolution}</p> : (
                <div className="flex flex-wrap gap-2">
                  <input aria-label={`Resolution for alert ${a.id}`} className={`${field} sm:w-80`} placeholder="What was done" value={resolution[a.id] ?? ""} onChange={(e) => setResolution((r) => ({ ...r, [a.id]: e.target.value }))} />
                  <Button size="sm" onClick={() => resolve(a)} aria-label={`Resolve alert ${a.id}`}>Resolve</Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function DataRightsPanel() {
  const qc = useQueryClient();
  const roles = useStaffRoles().data;
  const canWrite = Boolean(roles?.platform_admin);
  const rights = useQuery({ queryKey: ["data-rights"], queryFn: async () => rowsOf(await internal<Page<DataRights>>("GET", "platform-admin/market/data-rights")) });
  const sources = useQuery({ queryKey: ["market-sources"], enabled: canWrite, queryFn: () => internal<{ sources: { source: number; name: string }[] }>("GET", "platform-admin/market/sources") });
  const [v, setV] = useState({ source: "", evidence: "", effective_from: "", effective_until: "", public_display: true, aggregated_resale: false, raw_resale: false });
  const [error, setError] = useState<string | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!v.source || !v.evidence.trim() || !v.effective_from) return setError("Choose the source, give the agreement reference, and say when it starts.");
    try {
      await internal("POST", "platform-admin/market/data-rights", { ...v, source: Number(v.source), effective_until: v.effective_until || null });
      setV({ ...v, source: "", evidence: "", effective_from: "", effective_until: "" });
      await qc.invalidateQueries({ queryKey: ["data-rights"] });
    } catch (err) {
      setError(errMsg(err));
    }
  }
  async function revoke(r: DataRights) {
    setError(null);
    try {
      await internal("POST", `platform-admin/market/data-rights/${r.id}/revoke`, {});
      await qc.invalidateQueries({ queryKey: ["data-rights"] });
    } catch (err) {
      setError(errMsg(err));
    }
  }
  const allowed = (r: DataRights) => [r.public_display && "public display", r.aggregated_resale && "aggregated resale", r.raw_resale && "raw resale"].filter(Boolean).join(", ") || "nothing";

  return (
    <Card title="Data rights" description="What each source's agreement lets Days Rate do with its data. Records come from a signed agreement, never from assumption. Revoking takes effect at once.">
      {error && <div className="mb-3"><Notice tone="bad">{error}</Notice></div>}
      {rights.error ? <Notice tone="bad">{rights.error.message}</Notice> : rights.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : !rights.data.length ? <p className="text-sm text-cool-grey">No rights have been recorded, so no source&apos;s data is cleared for licensed products.</p> : (
        <ul className="divide-y divide-border">
          {rights.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium text-navy">{r.source_name}: {allowed(r)}</p>
                <p className="text-cool-grey">From {day(r.effective_from)}{r.effective_until ? ` to ${day(r.effective_until)}` : ""}. Evidence: {r.evidence}</p>
              </div>
              <div className="flex items-center gap-2">
                <Pill tone={r.revoked_at ? "bad" : "good"}>{r.revoked_at ? "Revoked" : "In force"}</Pill>
                {canWrite && !r.revoked_at && <Button size="sm" variant="outline" onClick={() => revoke(r)} aria-label={`Revoke rights for ${r.source_name}`}>Revoke</Button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      {canWrite ? (
        <form onSubmit={add} className="mt-6 space-y-3 border-t border-border pt-4">
          <h3 className="font-semibold text-navy">Record rights from a signed agreement</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">Source<select aria-label="Source" className={`${field} mt-1 w-full`} value={v.source} onChange={(e) => setV({ ...v, source: e.target.value })}><option value="">Choose…</option>{(sources.data?.sources ?? []).map((s) => <option key={s.source} value={s.source}>{s.name}</option>)}</select></label>
            <label className="text-sm">Agreement reference<input aria-label="Agreement reference" className={`${field} mt-1 w-full`} value={v.evidence} onChange={(e) => setV({ ...v, evidence: e.target.value })} /></label>
            <label className="text-sm">Effective from<input aria-label="Effective from" type="date" className={`${field} mt-1 w-full`} value={v.effective_from} onChange={(e) => setV({ ...v, effective_from: e.target.value })} /></label>
            <label className="text-sm">Until (optional)<input aria-label="Effective until" type="date" className={`${field} mt-1 w-full`} value={v.effective_until} onChange={(e) => setV({ ...v, effective_until: e.target.value })} /></label>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            {(["public_display", "aggregated_resale", "raw_resale"] as const).map((k) => <label key={k} className="flex items-center gap-2"><input type="checkbox" checked={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.checked })} />{label(k)}</label>)}
          </div>
          <Button type="submit">Record rights</Button>
        </form>
      ) : <p className="mt-4 text-xs text-cool-grey">Only platform administrators record or revoke rights.</p>}
    </Card>
  );
}

export function AnalystDesk() {
  return (
    <div className="space-y-6">
      <Dashboard />
      <QualityAlerts />
      <DataRightsPanel />
    </div>
  );
}
