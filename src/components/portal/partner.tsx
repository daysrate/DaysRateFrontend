"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { portal, PortalError } from "@/lib/portal/api";
import { PATH, STAGE_HELP, type Message, type PartnerApplied, type PartnerState, type Performance, type SourceHealth } from "@/lib/portal/partner";
import { cn } from "@/lib/utils";
import { Card, Notice, Pill } from "./parts";

const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "never");
const errMsg = (e: unknown) => (e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
const field = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";

export function Partner({ id }: { id: number }) {
  const state = useQuery({ queryKey: ["partner", id], queryFn: () => portal<PartnerState>("GET", `institutions/${id}/partner`) });
  if (state.error) return <Notice tone="bad">{state.error.message}</Notice>;
  if (state.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  const s = state.data;
  if (!s.applied) return <Apply id={id} interests={s.interests} />;
  return (
    <div className="space-y-6">
      <Progress s={s} />
      <Checks s={s} />
      <Agreements s={s} />
      <Integrations s={s} />
      <Health sources={s.health} />
      <Reporting id={id} />
      <Support id={id} />
    </div>
  );
}

function Apply({ id, interests }: { id: number; interests: { key: string; label: string }[] }) {
  const qc = useQueryClient();
  const [interest, setInterest] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await portal("POST", `institutions/${id}/partner/apply`, { interest, message });
      await qc.invalidateQueries({ queryKey: ["partner", id] });
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }
  return (
    <Card title="Become a Days Rate partner" description="Partners can have their referrals tracked and their rates compared on Days Rate.">
      <div className="space-y-4">
        <Notice tone="warn">Applying is not approval. Nothing is live until your institution is verified, an agreement is signed, a connection is set up, and it has passed testing. We will show you exactly where you are at each step.</Notice>
        <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">What are you interested in? (optional)
            <select className={`${field} mt-1`} value={interest} onChange={(e) => setInterest(e.target.value)}>
              <option value="">Not sure yet</option>
              {interests.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
            </select>
          </label>
          <label className="block text-sm">Anything we should know? (optional)
            <textarea className={`${field} mt-1`} rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          {error && <Notice tone="bad">{error}</Notice>}
          <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Submit application"}</Button>
        </form>
      </div>
    </Card>
  );
}

function Progress({ s }: { s: PartnerApplied }) {
  const suspended = s.stage === "SUSPENDED";
  const at = suspended ? PATH.indexOf(s.resume_stage as never) : PATH.indexOf(s.stage);
  const label = (k: string) => s.stages.find((x) => x.key === k)?.label ?? k;
  return (
    <Card title="Where you are" description="Each step is checked against real evidence before it changes.">
      {suspended && <div className="mb-4"><Notice tone="bad">Your partnership is suspended{s.status_note ? `: ${s.status_note}` : "."} It was at “{label(s.resume_stage)}” and can only return there.</Notice></div>}
      <ol className="grid gap-2 sm:grid-cols-3" aria-label="Partner stages">
        {PATH.map((k, i) => {
          const done = i < at, current = i === at;
          return (
            <li key={k} aria-current={current && !suspended ? "step" : undefined} className={cn("rounded-lg border px-3 py-2 text-sm", current ? (suspended ? "border-destructive bg-destructive/5" : "border-brand-blue bg-pale-blue") : done ? "border-green-300 bg-green-50" : "border-border text-cool-grey")}>
              <span className="font-medium">{i + 1}. {label(k)}</span>
              <span className="block text-xs">{done ? "Done" : current ? (suspended ? "Suspended here" : "Current") : "Not yet"}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-sm text-cool-grey">{STAGE_HELP[s.stage]}</p>
      {!suspended && s.status_note && <p className="mt-1 text-sm">{s.status_note}</p>}
      {s.stage === "LIVE" && s.live_conditions_unmet.length > 0 && (
        <div className="mt-3"><Notice tone="warn">Some conditions for being live no longer hold: {s.live_conditions_unmet.join("; ")}. Days Rate may pause your listing until they are fixed.</Notice></div>
      )}
      {s.history.length > 0 && (
        <details className="mt-4 text-sm"><summary className="cursor-pointer text-brand-blue">History</summary>
          <ul className="mt-2 space-y-1">{s.history.map((h, i) => <li key={i}>{when(h.at)}: {label(h.to)}{h.reason && h.reason !== label(h.to) ? ` — ${h.reason}` : ""}</li>)}</ul>
        </details>
      )}
    </Card>
  );
}

function Checks({ s }: { s: PartnerApplied }) {
  return (
    <Card title="What has to be true to go live" description="These are read from the system, not from anyone's say-so.">
      <ul className="space-y-2 text-sm">
        {s.checks.map((c) => (
          <li key={c.key} className="flex items-start gap-3">
            <Pill tone={c.applicable === false ? "neutral" : c.met ? "good" : "warn"}>{c.applicable === false ? "Not needed yet" : c.met ? "Met" : "Not yet"}</Pill>
            <span><span className="font-medium">{c.label}.</span> <span className="text-cool-grey">{c.detail}</span></span>
          </li>
        ))}
      </ul>
      {!s.checks.find((c) => c.key === "institution_verified")?.met && <p className="mt-3 text-sm"><Link className="text-brand-blue underline" href={`/portal/${s.institution.id}/verification`}>Go to verification</Link></p>}
    </Card>
  );
}

function Agreements({ s }: { s: PartnerApplied }) {
  return (
    <Card title="Agreements" description="Agreements are recorded by Days Rate after they are signed.">
      {s.partnerships.length === 0 ? <p className="text-sm text-cool-grey">No agreement is recorded yet.</p> : (
        <ul className="divide-y divide-border text-sm">
          {s.partnerships.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span><span className="font-medium">{p.agreement_reference}</span> · {p.partnership_type.replaceAll("_", " ").toLowerCase()} · from {p.starts_on}{p.ends_on ? ` to ${p.ends_on}` : ""}</span>
              <Pill tone={p.status === "ACTIVE" ? "good" : p.status === "SUSPENDED" ? "bad" : "neutral"}>{p.status.replaceAll("_", " ").toLowerCase()}</Pill>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Integrations({ s }: { s: PartnerApplied }) {
  return (
    <Card title="Integrations and credentials" description="Secrets are never entered or shown on this site. Share credentials with Days Rate only through the secure channel in your agreement.">
      {s.integrations.length === 0 ? <p className="text-sm text-cool-grey">No integration has been set up. Where there is no partner connection, verified institutions can submit rates by hand on the <Link className="text-brand-blue underline" href={`/portal/${s.institution.id}/rates`}>Rates tab</Link>.</p> : (
        <ul className="space-y-3 text-sm">
          {s.integrations.map((i) => (
            <li key={i.id} className="rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-medium">{i.name} <span className="font-normal text-cool-grey">({i.method_label})</span></span><Pill tone={i.status === "APPROVED" ? "good" : i.status === "DISABLED" ? "bad" : "neutral"}>{i.status.toLowerCase()}</Pill></div>
              {i.status === "APPROVED" && !i.in_use && <p><Pill tone="warn">Not in use</Pill> Approved, but it isn&apos;t used for referrals until your partner status reaches Integration verified.</p>}
              {i.destination_host && <p className="text-cool-grey">Sends visitors to {i.destination_host}</p>}
              <p className="mt-1">{i.readiness.ready ? "Ready to use." : `Not ready: ${i.readiness.reason || "waiting on setup"}${i.readiness.needs.length ? ` (needs ${i.readiness.needs.join(", ")})` : ""}.`}</p>
              {i.needs_secret && <p>Credential: <Pill tone={i.secret_configured ? "good" : "warn"}>{i.secret_configured ? "Configured on Days Rate's side" : "Not configured yet"}</Pill></p>}
              {i.webhook_url && <p className="break-all text-cool-grey">Conversion webhook address: {i.webhook_url}</p>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

const RELIABILITY = { RELIABLE: "good", DEGRADED: "warn", UNRELIABLE: "bad" } as const;

function Health({ sources }: { sources: SourceHealth[] }) {
  return (
    <Card title="Rate submission and freshness" description="What Days Rate has recorded about your rates. Nothing here is estimated.">
      {sources.length === 0 ? <p className="text-sm text-cool-grey">No rate source is set up for your institution yet, so there is nothing to report.</p> : (
        <ul className="space-y-3 text-sm">
          {sources.map((h) => (
            <li key={h.id} className="rounded-lg border border-border p-3">
              <div className="flex flex-wrap items-center gap-2"><span className="font-medium">{h.name}</span><span className="text-cool-grey">{h.type}</span><Pill tone={RELIABILITY[h.reliability as keyof typeof RELIABILITY] ?? "neutral"}>{h.reliability.toLowerCase()}</Pill><Pill>{h.status.replaceAll("_", " ").toLowerCase()}</Pill></div>
              <p className="mt-1">Latest rate: {h.latest_rate_at ? when(h.latest_rate_at) : "none received"} — {h.fresh === null ? "freshness unknown" : h.fresh ? "fresh" : `stale (older than ${Math.round(h.staleness_threshold_seconds / 3600 * 10) / 10} h)`}</p>
              <p>Last success: {when(h.last_success_at)}. Last failure: {h.last_failure_at ? `${when(h.last_failure_at)}${h.last_failure_reason ? ` (${h.last_failure_reason})` : ""}` : "none"}. Failures in a row: {h.consecutive_failures}.</p>
              <p className="text-cool-grey">Last 30 days: {Object.entries(h.quotations_30d).map(([k, v]) => `${v} ${k.toLowerCase().replace("_", " ")}`).join(", ")}</p>
              {h.recent_runs.length > 0 && <details className="mt-1"><summary className="cursor-pointer text-brand-blue">Recent runs</summary><ul className="mt-1 space-y-0.5">{h.recent_runs.map((r, i) => <li key={i}>{when(r.started_at)}: {r.status.toLowerCase()}, {r.created} accepted, {r.rejected} rejected{r.error ? ` — ${r.error}` : ""}</li>)}</ul></details>}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Reporting({ id }: { id: number }) {
  const q = useQuery({ queryKey: ["partner-performance", id], retry: false, queryFn: () => portal<Performance>("GET", `institutions/${id}/affiliate-dashboard`) });
  return (
    <Card title="Referrals and conversions" description="Your own referrals and the conversions providers confirmed. No customer is ever identified.">
      {q.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : q.error ? <Notice tone="info">{q.error.message}</Notice> : (
        <div className="space-y-3 text-sm">
          <p className="text-cool-grey">{q.data.period.from} to {q.data.period.to}</p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Referrals" value={q.data.referrals.total} />
            <Stat label="Followed to provider" value={q.data.referrals.followed} />
            <Stat label="Confirmed conversions" value={q.data.conversions.live_matched} />
            <Stat label="Conversion rate" value={q.data.conversions.conversion_rate_percent === null ? "not enough data" : `${q.data.conversions.conversion_rate_percent}%`} />
          </dl>
          {q.data.referrals.total === 0 && <p className="text-cool-grey">No referrals in this period.</p>}
        </div>
      )}
    </Card>
  );
}

const Stat = ({ label, value }: { label: string; value: number | string }) => <div><dt className="text-xs text-cool-grey">{label}</dt><dd className="text-lg font-semibold text-navy">{value}</dd></div>;

function Support({ id }: { id: number }) {
  const qc = useQueryClient();
  const thread = useQuery({ queryKey: ["partner-messages", id], queryFn: () => portal<Message[]>("GET", `institutions/${id}/partner/messages`) });
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return setError("Write a message first.");
    setError(null);
    setBusy(true);
    try {
      await portal("POST", `institutions/${id}/partner/messages`, { body });
      setBody("");
      await qc.invalidateQueries({ queryKey: ["partner-messages", id] });
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card title="Support" description="Ask Days Rate about your application, agreement or integration. Replies appear here.">
      {(thread.data ?? []).length === 0 ? <p className="text-sm text-cool-grey">No messages yet.</p> : (
        <ul className="mb-4 space-y-2 text-sm">
          {thread.data!.map((m) => <li key={m.id} className={cn("rounded-lg px-3 py-2", m.from_staff ? "bg-pale-blue" : "bg-muted")}><span className="text-xs text-cool-grey">{m.author} · {when(m.at)}</span><p className="whitespace-pre-wrap">{m.body}</p></li>)}
        </ul>
      )}
      <form onSubmit={send} className="space-y-2">
        <label className="block text-sm">Message<textarea className={`${field} mt-1`} rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
        {error && <Notice tone="bad">{error}</Notice>}
        <Button type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</Button>
      </form>
    </Card>
  );
}
