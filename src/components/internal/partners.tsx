"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Card, Notice, Pill } from "@/components/portal/parts";
import { internal, PortalError } from "@/lib/portal/api";
import { PATH, STAGE_HELP, type Check, type HistoryItem, type Message, type PartnerApplied, type StageKey } from "@/lib/portal/partner";
import { useStaffRoles, when } from "./use-internal";

const errMsg = (e: unknown) => (e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
const field = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";

type Row = { id: number; institution: number; institution_name: string; institution_status: string; stage: StageKey; stage_label: string; interest: string; applied_at: string; stage_changed_at: string; live_conditions_unmet: string[] };
type Test = { id: number; kind: string; passed: boolean; evidence: string; at: string; by: string; integration: number | null };
type Detail = PartnerApplied & { id: number; message: string; independent: boolean; tests: Test[]; messages: Message[]; test_kinds: { key: string; label: string }[]; history: HistoryItem[]; checks: Check[] };

export function PartnerQueue() {
  const [stage, setStage] = useState("");
  const list = useQuery({ queryKey: ["admin-partners", stage], queryFn: () => internal<Row[]>("GET", `platform-admin/partners${stage ? `?stage=${stage}` : ""}`) });
  return (
    <Card title="Partner applications and lifecycle" description="Every stage change is checked against evidence and recorded under your name.">
      <label className="mb-4 block text-sm sm:w-64">Stage
        <select className={`${field} mt-1`} value={stage} onChange={(e) => setStage(e.target.value)}>
          <option value="">All</option>
          {[...PATH, "SUSPENDED"].map((s) => <option key={s} value={s}>{s.charAt(0) + s.slice(1).toLowerCase().replaceAll("_", " ")}</option>)}
        </select>
      </label>
      {list.error ? <Notice tone="bad">{list.error.message}</Notice> : list.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : list.data.length === 0 ? <p className="text-sm text-cool-grey">No partners at this stage.</p> : (
        <ul className="divide-y divide-border">
          {list.data.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div><p className="font-medium text-navy">{r.institution_name}</p><p className="text-cool-grey">Applied {when(r.applied_at)}{r.interest ? ` · interested in ${r.interest.replaceAll("_", " ").toLowerCase()}` : ""}</p>
                {r.live_conditions_unmet.length > 0 && <p className="text-destructive">Live conditions no longer hold: {r.live_conditions_unmet.join("; ")}</p>}</div>
              <div className="flex items-center gap-3"><Pill tone={r.stage === "LIVE" ? "good" : r.stage === "SUSPENDED" ? "bad" : "info"}>{r.stage_label}</Pill><Link className="text-brand-blue hover:underline" href={`/internal/partners/${r.id}`} aria-label={`Open ${r.institution_name}`}>Open</Link></div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function PartnerCase({ id }: { id: number }) {
  const qc = useQueryClient();
  const roles = useStaffRoles();
  const q = useQuery({ queryKey: ["admin-partner", id], queryFn: () => internal<Detail>("GET", `platform-admin/partners/${id}`) });
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin-partner", id] }), qc.invalidateQueries({ queryKey: ["admin-partners"] })]);
  if (q.error) return <Notice tone="bad">{q.error.message}</Notice>;
  if (q.isPending || !roles.data) return <p className="text-sm text-cool-grey">Loading…</p>;
  const d = q.data;
  const canAct = roles.data.platform_admin && d.independent;
  return (
    <div className="space-y-6">
      <Card title={d.institution.name} description={`${d.stage_label}${d.stage === "SUSPENDED" ? ` (returns to ${d.stages.find((s) => s.key === d.resume_stage)?.label ?? d.resume_stage})` : ""} · institution ${d.institution.status.toLowerCase().replaceAll("_", " ")}`}>
        <p className="text-sm text-cool-grey">{STAGE_HELP[d.stage]}</p>
        {d.message && <p className="mt-2 text-sm"><span className="font-medium">Applicant wrote:</span> {d.message}</p>}
        {d.live_conditions_unmet.length > 0 && <div className="mt-3"><Notice tone="bad">Live, but these no longer hold: {d.live_conditions_unmet.join("; ")}. Consider suspending.</Notice></div>}
        {!d.independent && <div className="mt-3"><Notice tone="warn">You belong to this institution, so someone else must decide on it.</Notice></div>}
        {!roles.data.platform_admin && <div className="mt-3"><Notice>You can read this record. Only platform administrators change it.</Notice></div>}
      </Card>
      <Conditions checks={d.checks} />
      {canAct && <StageControl d={d} onDone={refresh} />}
      <Tests d={d} canAct={canAct} onDone={refresh} />
      <Card title="History">
        <ul className="space-y-1 text-sm">{d.history.map((h, i) => <li key={i}>{when(h.at)}: {d.stages.find((s) => s.key === h.to)?.label ?? h.to}{h.reason ? ` — ${h.reason}` : ""}</li>)}</ul>
      </Card>
      <Thread d={d} canReply={roles.data.platform_admin} onDone={refresh} />
    </div>
  );
}

function Conditions({ checks }: { checks: Check[] }) {
  return (
    <Card title="Evidence" description="Read from the system. The next stage is refused if its conditions are not met.">
      <ul className="space-y-2 text-sm">{checks.map((c) => <li key={c.key} className="flex items-start gap-3"><Pill tone={c.applicable === false ? "neutral" : c.met ? "good" : "warn"}>{c.applicable === false ? "Not needed yet" : c.met ? "Met" : "Not yet"}</Pill><span>{c.label}. <span className="text-cool-grey">{c.detail}</span></span></li>)}</ul>
    </Card>
  );
}

function StageControl({ d, onDone }: { d: Detail; onDone: () => Promise<unknown> }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const suspended = d.stage === "SUSPENDED";
  const next = suspended ? d.resume_stage : PATH[PATH.indexOf(d.stage) + 1];
  const label = (k: string) => d.stages.find((s) => s.key === k)?.label ?? k;
  async function go(to: string) {
    setError(null);
    setDone(null);
    if ((to === "SUSPENDED" || suspended) && !reason.trim()) return setError(to === "SUSPENDED" ? "Say why the partner is being suspended." : "Say why the suspension is being lifted.");
    try {
      await internal("POST", `platform-admin/partners/${d.id}/transition`, { to, reason });
      setReason("");
      setDone(`Now: ${label(to)}.`);
      await onDone();
    } catch (e) {
      setError(errMsg(e));
    }
  }
  return (
    <Card title="Change stage" description="One step at a time. The reason is shown to the institution.">
      <label className="block text-sm">Reason (shown to the institution)<input className={`${field} mt-1`} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} /></label>
      {error && <div className="mt-3"><Notice tone="bad">{error}</Notice></div>}
      {done && <div className="mt-3"><Notice>{done}</Notice></div>}
      <div className="mt-3 flex flex-wrap gap-2">
        {next && <Button type="button" onClick={() => go(next)}>{suspended ? `Resume at ${label(next)}` : `Move to ${label(next)}`}</Button>}
        {!suspended && <Button type="button" variant="outline" onClick={() => go("SUSPENDED")}>Suspend</Button>}
      </div>
    </Card>
  );
}

function Tests({ d, canAct, onDone }: { d: Detail; canAct: boolean; onDone: () => Promise<unknown> }) {
  const [kind, setKind] = useState(d.test_kinds[0]?.key ?? "");
  const [evidence, setEvidence] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function record(passed: boolean) {
    setError(null);
    if (evidence.trim().length < 10) return setError("Describe what was run and what was seen.");
    try {
      await internal("POST", `platform-admin/partners/${d.id}/tests`, { kind, passed, evidence });
      setEvidence("");
      await onDone();
    } catch (e) {
      setError(errMsg(e));
    }
  }
  return (
    <Card title="Test records" description="A person records what was actually tested. The system never marks a test as passed on its own.">
      {d.tests.length === 0 ? <p className="text-sm text-cool-grey">No test has been recorded.</p> : (
        <ul className="mb-4 space-y-2 text-sm">{d.tests.map((t) => <li key={t.id}><Pill tone={t.passed ? "good" : "bad"}>{t.passed ? "Passed" : "Failed"}</Pill> {d.test_kinds.find((k) => k.key === t.kind)?.label ?? t.kind} · {when(t.at)} · {t.by}<p className="text-cool-grey">{t.evidence}</p></li>)}</ul>
      )}
      {canAct && d.stage === "INTEGRATION_TESTING" && (
        <div className="space-y-2">
          <label className="block text-sm">What was tested<select className={`${field} mt-1`} value={kind} onChange={(e) => setKind(e.target.value)}>{d.test_kinds.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}</select></label>
          <label className="block text-sm">Evidence<textarea className={`${field} mt-1`} rows={3} value={evidence} onChange={(e) => setEvidence(e.target.value)} /></label>
          {error && <Notice tone="bad">{error}</Notice>}
          <div className="flex gap-2"><Button type="button" onClick={() => record(true)}>Record as passed</Button><Button type="button" variant="outline" onClick={() => record(false)}>Record as failed</Button></div>
        </div>
      )}
    </Card>
  );
}

function Thread({ d, canReply, onDone }: { d: Detail; canReply: boolean; onDone: () => Promise<unknown> }) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return setError("Write a message first.");
    setError(null);
    try {
      await internal("POST", `platform-admin/partners/${d.id}/messages`, { body });
      setBody("");
      await onDone();
    } catch (err) {
      setError(errMsg(err));
    }
  }
  return (
    <Card title="Messages">
      {d.messages.length === 0 ? <p className="text-sm text-cool-grey">No messages.</p> : <ul className="mb-4 space-y-2 text-sm">{d.messages.map((m) => <li key={m.id} className={m.from_staff ? "rounded-lg bg-pale-blue px-3 py-2" : "rounded-lg bg-muted px-3 py-2"}><span className="text-xs text-cool-grey">{m.author} · {when(m.at)}</span><p className="whitespace-pre-wrap">{m.body}</p></li>)}</ul>}
      {canReply && (
        <form onSubmit={send} className="space-y-2">
          <label className="block text-sm">Reply<textarea className={`${field} mt-1`} rows={3} maxLength={4000} value={body} onChange={(e) => setBody(e.target.value)} /></label>
          {error && <Notice tone="bad">{error}</Notice>}
          <Button type="submit">Send reply</Button>
        </form>
      )}
    </Card>
  );
}
