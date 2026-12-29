"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { internal, PortalError } from "@/lib/portal/api";
import type { EditorialItem, Page, Revision } from "@/lib/internal/types";
import { Card, Notice, Pill, slugify } from "@/components/portal/parts";
import { rowsOf, when } from "./use-internal";

import { KINDS, type Kind } from "@/lib/internal/kinds";

const field = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const STATUS_LABEL: Record<EditorialItem["status"], string> = { DRAFT: "Draft", IN_REVIEW: "In review", APPROVED: "Approved", SCHEDULED: "Scheduled", PUBLISHED: "Published", ARCHIVED: "Archived" };
const STATUS_TONE = { DRAFT: "neutral", IN_REVIEW: "info", APPROVED: "info", SCHEDULED: "warn", PUBLISHED: "good", ARCHIVED: "neutral" } as const;

/** Which buttons to offer. This mirrors the backend's workflow for display only; the backend decides. */
const ACTIONS: Record<EditorialItem["status"], { action: string; label: string; needs?: "note" | "date" }[]> = {
  DRAFT: [{ action: "submit", label: "Submit for review" }, { action: "archive", label: "Archive" }],
  IN_REVIEW: [{ action: "approve", label: "Approve" }, { action: "request-changes", label: "Request changes", needs: "note" }, { action: "archive", label: "Archive" }],
  APPROVED: [{ action: "publish", label: "Publish now" }, { action: "schedule", label: "Schedule", needs: "date" }, { action: "request-changes", label: "Request changes", needs: "note" }, { action: "archive", label: "Archive" }],
  SCHEDULED: [{ action: "publish", label: "Publish now" }, { action: "unschedule", label: "Unschedule" }, { action: "archive", label: "Archive" }],
  PUBLISHED: [{ action: "archive", label: "Archive" }],
  ARCHIVED: [{ action: "restore", label: "Restore as draft" }],
};

const errMsg = (e: unknown) => (e instanceof PortalError ? e.message : "Something went wrong. Please try again.");

export function EditorialList({ kind }: { kind: Kind }) {
  const cfg = KINDS[kind];
  const router = useRouter();
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const qs = new URLSearchParams({ ...(status ? { status } : {}), ...(search ? { search } : {}) }).toString();
  const q = useQuery({ queryKey: ["editorial", kind, status, search], queryFn: async () => rowsOf(await internal<Page<EditorialItem>>("GET", `${cfg.base}${qs ? `?${qs}` : ""}`)) });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">Status
          <select aria-label="Status" className={`${field} mt-1`} value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="text-sm">Search title
          <input aria-label="Search title" className={`${field} mt-1`} value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Button onClick={() => setCreating((v) => !v)}>{creating ? "Close" : `New ${cfg.singular}`}</Button>
      </div>
      {creating && <CreateForm kind={kind} onCreated={(id) => router.push(`/internal/content/${kind}/${id}`)} />}
      <Card title={cfg.plural}>
        {q.error ? <Notice tone="bad">{q.error.message}</Notice> : q.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : !q.data.length ? <p className="text-sm text-cool-grey">Nothing here yet.</p> : (
          <ul className="divide-y divide-border">
            {q.data.map((it) => (
              <li key={it.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/internal/content/${kind}/${it.id}`} className="font-medium text-brand-blue hover:underline">{it.title}</Link>
                  <p className="text-xs text-cool-grey">{it.updated_at ? `Updated ${when(it.updated_at)}` : ""}{it.published_at ? `, ${it.status === "SCHEDULED" ? "goes live" : "published"} ${when(it.published_at)}` : ""}</p>
                </div>
                <Pill tone={STATUS_TONE[it.status]}>{STATUS_LABEL[it.status]}</Pill>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function CreateForm({ kind, onCreated }: { kind: Kind; onCreated: (id: number) => void }) {
  const cats = useQuery({ queryKey: ["academy-categories"], enabled: kind === "articles", queryFn: async () => rowsOf(await internal<Page<{ slug: string; name: string; is_active: boolean }>>("GET", "platform-admin/academy/categories")) });
  const [v, setV] = useState({ title: "", summary: "", body: "", category: "", kind: "DAILY", period_start: "", period_end: "", pairs: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    let body: Record<string, unknown>;
    if (kind === "articles") {
      if (!v.title.trim() || !v.summary.trim() || !v.body.trim() || !v.category) return setError("Title, category, summary and body are all needed.");
      body = { title: v.title, slug: slugify(v.title), summary: v.summary, body: v.body, category: v.category, content_type: "ARTICLE" };
    } else {
      if (!v.period_start || !v.period_end) return setError("Choose the period the report covers.");
      body = { kind: v.kind, period_start: v.period_start, period_end: v.period_end, pairs: v.pairs.split(",").map((p) => p.trim()).filter(Boolean) };
      if (v.title.trim()) Object.assign(body, { title: v.title, slug: slugify(v.title), summary: v.summary, body: v.body });
    }
    setBusy(true);
    try {
      const made = await internal<{ id: number }>("POST", KINDS[kind].base, body);
      onCreated(made.id);
    } catch (err) {
      setError(errMsg(err));
      setBusy(false);
    }
  }

  return (
    <Card title={`New ${KINDS[kind].singular}`} description={kind === "reports" ? "Figures are calculated from stored quotations, never typed in. Leave the text blank to get a factual draft." : undefined}>
      <form onSubmit={submit} className="space-y-3">
        {kind === "reports" && (
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="text-sm">Kind<select className={`${field} mt-1`} value={v.kind} onChange={set("kind")}>{["DAILY", "WEEKLY", "PAIR", "COMPARISON", "REGIONAL", "RESEARCH"].map((k) => <option key={k}>{k}</option>)}</select></label>
            <label className="text-sm">From<input type="date" className={`${field} mt-1`} value={v.period_start} onChange={set("period_start")} /></label>
            <label className="text-sm">To<input type="date" className={`${field} mt-1`} value={v.period_end} onChange={set("period_end")} /></label>
            <label className="text-sm">Pairs (comma separated)<input className={`${field} mt-1`} placeholder="USD/NGN, GBP/NGN" value={v.pairs} onChange={set("pairs")} /></label>
          </div>
        )}
        <label className="block text-sm">Title<input className={`${field} mt-1`} value={v.title} onChange={set("title")} /></label>
        {kind === "articles" && (
          <label className="block text-sm">Category
            <select className={`${field} mt-1`} value={v.category} onChange={set("category")}>
              <option value="">Choose…</option>
              {(cats.data ?? []).filter((c) => c.is_active).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
            {cats.data && !cats.data.some((c) => c.is_active) && (
              <span className="mt-1 block text-xs text-cool-grey">There are no categories yet. <Link href="/internal/content/categories" className="text-brand-blue hover:underline">Add one first.</Link></span>
            )}
          </label>
        )}
        <label className="block text-sm">Summary<input className={`${field} mt-1`} value={v.summary} onChange={set("summary")} /></label>
        <label className="block text-sm">Body<textarea rows={6} className={`${field} mt-1`} value={v.body} onChange={set("body")} /></label>
        {error && <Notice tone="bad">{error}</Notice>}
        <Button type="submit" disabled={busy}>Create draft</Button>
      </form>
    </Card>
  );
}

export function EditorialItemView({ kind, id }: { kind: Kind; id: number }) {
  const cfg = KINDS[kind];
  const qc = useQueryClient();
  const item = useQuery({ queryKey: ["editorial-item", kind, id], queryFn: () => internal<EditorialItem>("GET", `${cfg.base}/${id}`) });
  const revisions = useQuery({ queryKey: ["editorial-revisions", kind, id], queryFn: async () => rowsOf(await internal<Page<Revision>>("GET", `${cfg.base}/${id}/revisions`)) });
  const [draft, setDraft] = useState<Partial<EditorialItem> | null>(null);
  const [note, setNote] = useState("");
  const [publishAt, setPublishAt] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = () => Promise.all([qc.invalidateQueries({ queryKey: ["editorial-item", kind, id] }), qc.invalidateQueries({ queryKey: ["editorial-revisions", kind, id] })]);

  async function run(label: string, fn: () => Promise<unknown>) {
    setError(null);
    setSaved(null);
    setBusy(true);
    try {
      await fn();
      await reload();
      setSaved(label);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setBusy(false);
    }
  }

  if (item.error) return <Notice tone="bad">{item.error.message}</Notice>;
  if (item.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  const it = { ...item.data, ...draft };
  const status = item.data.status;
  const edit = (k: keyof EditorialItem) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setDraft((d) => ({ ...d, [k]: e.target.value }));

  function transition(a: { action: string; needs?: "note" | "date" }) {
    if (a.needs === "note" && !note.trim()) return setError("Say what needs to change.");
    if (a.needs === "date" && !publishAt) return setError("Choose when it should go live.");
    const body = { note, ...(a.needs === "date" ? { publish_at: new Date(publishAt).toISOString() } : {}) };
    return run(`Done: ${a.action.replace("-", " ")}.`, () => internal("POST", `${cfg.base}/${id}/${a.action}`, body));
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Pill tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Pill>
        {item.data.published_at && <span className="text-sm text-cool-grey">{status === "SCHEDULED" ? "Goes live" : "Published"} {when(item.data.published_at)}</span>}
      </div>
      {item.data.review_note && <Notice tone="warn">Reviewer&apos;s note: {item.data.review_note}</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      {saved && <Notice>{saved}</Notice>}

      <Card title="Content" description={kind === "reports" ? "Figures are calculated and can't be typed in. Once published, a report can't be edited: archive it and publish a replacement." : undefined}>
        <div className="space-y-3">
          <label className="block text-sm">Title<input className={`${field} mt-1`} value={it.title ?? ""} onChange={edit("title")} /></label>
          <label className="block text-sm">Summary<input className={`${field} mt-1`} value={it.summary ?? ""} onChange={edit("summary")} /></label>
          {kind === "articles" && <label className="block text-sm">Byline<input className={`${field} mt-1`} value={it.byline ?? ""} onChange={edit("byline")} /></label>}
          <label className="block text-sm">Body<textarea rows={12} className={`${field} mt-1 font-mono`} value={it.body ?? ""} onChange={edit("body")} /></label>
          <div className="flex flex-wrap gap-2">
            <Button disabled={busy || !draft} onClick={() => run("Saved.", async () => { await internal("PATCH", `${cfg.base}/${id}`, draft); setDraft(null); })}>Save changes</Button>
            {kind === "reports" && <Button variant="outline" disabled={busy} onClick={() => run("Figures refreshed.", () => internal("POST", `${cfg.base}/${id}/refresh-figures`, {}))}>Refresh figures</Button>}
            <Link href={`${cfg.base.includes("academy") ? "/education" : "/market-insights"}`} className="self-center text-sm text-cool-grey hover:underline">Public pages show published items only</Link>
          </div>
        </div>
      </Card>

      <Card title="Workflow" description="Authors submit; a different editor approves and publishes. You can't approve or publish your own work.">
        <div className="space-y-3">
          <label className="block text-sm">Note (required when requesting changes)<input aria-label="Workflow note" className={`${field} mt-1`} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {ACTIONS[status].some((a) => a.needs === "date") && <label className="block text-sm">Go live at<input aria-label="Go live at" type="datetime-local" className={`${field} mt-1 sm:max-w-xs`} value={publishAt} onChange={(e) => setPublishAt(e.target.value)} /></label>}
          <div className="flex flex-wrap gap-2">
            {ACTIONS[status].map((a) => <Button key={a.action} variant={a.action === "archive" || a.action === "request-changes" ? "outline" : "default"} disabled={busy || (draft !== null && a.action !== "archive")} onClick={() => transition(a)}>{a.label}</Button>)}
          </div>
          {draft && <p className="text-xs text-cool-grey">Save your changes before moving it along.</p>}
        </div>
      </Card>

      <Card title="Revisions" description="Every save is kept. Restoring one makes a new revision; nothing is lost.">
        {revisions.error ? <Notice tone="bad">{revisions.error.message}</Notice> : !revisions.data?.length ? <p className="text-sm text-cool-grey">No revisions yet.</p> : (
          <ul className="divide-y divide-border text-sm">
            {revisions.data.map((r) => (
              <li key={r.number} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>#{r.number}, {when(r.created_at)}{r.note ? `: ${r.note}` : ""}</span>
                <Button size="sm" variant="outline" disabled={busy} aria-label={`Restore revision ${r.number}`} onClick={() => run(`Restored revision ${r.number}.`, () => internal("POST", `${cfg.base}/${id}/revisions/${r.number}/restore`, {}))}>Restore</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
