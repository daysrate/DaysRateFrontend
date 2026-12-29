"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { internal } from "@/lib/portal/api";
import type { CaseCredential, CaseDocument, Page, VerificationCase, VerificationRow } from "@/lib/internal/types";
import { Card, Notice, Pill } from "@/components/portal/parts";
import { BranchList } from "./branches";
import { day, rowsOf, useAct, when } from "./use-internal";

const select = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const area = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const docTone = (s: string) => (s === "APPROVED" ? "good" : s === "REJECTED" ? "bad" : s === "PENDING_REVIEW" || s === "UNDER_REVIEW" ? "info" : "warn");

const BranchesLink = () => (
  <p className="text-sm">
    <Link href="/internal/compliance/branches" className="font-medium text-brand-blue hover:underline">Review branches</Link>
    <span className="text-cool-grey"> (new branches are decided separately from the institution)</span>
  </p>
);

export function ComplianceQueue() {
  const q = useQuery({ queryKey: ["verification-queue"], queryFn: async () => rowsOf(await internal<Page<VerificationRow>>("GET", "platform-admin/verifications")) });
  if (q.error) return <Notice tone="bad">{q.error.message}</Notice>;
  if (q.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  if (!q.data.length) return <div className="space-y-4"><BranchesLink /><Card><p className="text-sm text-cool-grey">Nothing is waiting for review.</p></Card></div>;
  return (
    <div className="space-y-4">
    <BranchesLink />
    <Card title="Waiting for review" description="Opening a case is recorded in the audit log.">
      <ul className="divide-y divide-border">
        {q.data.map((v) => (
          <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div>
              <p className="font-medium text-navy">{v.institution_name}</p>
              <p className="text-sm text-cool-grey">Submitted {when(v.submitted_at)}</p>
            </div>
            <div className="flex items-center gap-3">
              <Pill tone="info">{v.status === "IN_REVIEW" ? "In review" : "Submitted"}</Pill>
              <Link href={`/internal/compliance/${v.id}`} className="text-sm font-medium text-brand-blue hover:underline" aria-label={`Open case for ${v.institution_name}`}>Open case</Link>
            </div>
          </li>
        ))}
      </ul>
    </Card>
    </div>
  );
}

function DocumentReview({ doc, institution, reload, locked }: { doc: CaseDocument; institution: number; reload: () => Promise<unknown>; locked: boolean }) {
  const [decision, setDecision] = useState("APPROVED");
  const [comment, setComment] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const { act, error, busy } = useAct(reload);
  async function submit() {
    if (decision !== "APPROVED" && !comment.trim()) return setLocal("Say why, so the institution knows what to fix.");
    setLocal(null);
    if (await act(`platform-admin/documents/${doc.id}/review`, { decision, comment })) setComment("");
  }
  return (
    <li className="space-y-3 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium text-navy">{doc.document_type.replace(/_/g, " ").toLowerCase()}</span>
        <Pill tone={docTone(doc.status)}>{doc.status.replace(/_/g, " ").toLowerCase()}</Pill>
        <a href={`/api/portal/institutions/${institution}/documents/${doc.id}/download`} target="_blank" rel="noopener noreferrer" className="text-sm text-brand-blue hover:underline">
          Open {doc.original_filename} (recorded)
        </a>
      </div>
      <p className="text-xs text-cool-grey">Uploaded {day(doc.created_at)}{doc.expires_on ? `, expires ${day(doc.expires_on)}` : ""}</p>
      {doc.reviews.length > 0 && (
        <ul className="space-y-1 text-sm text-cool-grey">
          {doc.reviews.map((r, i) => <li key={i}>{r.decision.replace(/_/g, " ").toLowerCase()} by {r.reviewer || "staff"}, {when(r.at)}{r.comment ? `: ${r.comment}` : ""}</li>)}
        </ul>
      )}
      {!locked && (
        <div className="grid gap-2 sm:grid-cols-[12rem_1fr_auto] sm:items-start">
          <select aria-label={`Decision for ${doc.original_filename}`} className={select} value={decision} onChange={(e) => setDecision(e.target.value)}>
            <option value="APPROVED">Approve</option>
            <option value="REJECTED">Reject</option>
            <option value="RESUBMISSION_REQUIRED">Ask to resubmit</option>
          </select>
          <input aria-label={`Comment for ${doc.original_filename}`} className={select} placeholder="Comment (shown to the institution)" value={comment} onChange={(e) => setComment(e.target.value)} />
          <Button size="sm" disabled={busy} onClick={submit} aria-label={`Record review of ${doc.original_filename}`}>Record</Button>
        </div>
      )}
      {(local || error) && <Notice tone="bad">{local ?? error}</Notice>}
    </li>
  );
}

function CredentialReview({ c, reload, locked }: { c: CaseCredential; reload: () => Promise<unknown>; locked: boolean }) {
  const [notes, setNotes] = useState("");
  const { act, error, busy } = useAct(reload);
  return (
    <li className="space-y-2 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium text-navy">{c.issuing_authority}: {c.licence_number}</span>
        <Pill tone={c.status === "VERIFIED" ? "good" : c.status === "REJECTED" ? "bad" : "info"}>{c.status.toLowerCase()}</Pill>
      </div>
      <p className="text-xs text-cool-grey">{c.credential_type.toLowerCase()}{c.licence_category ? `, ${c.licence_category}` : ""}{c.expiry_date ? `, expires ${day(c.expiry_date)}` : ""}</p>
      {!locked && (
        <div className="flex flex-wrap gap-2">
          <input aria-label={`Notes for ${c.licence_number}`} className={`${select} sm:max-w-sm`} placeholder="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <Button size="sm" disabled={busy} onClick={() => act(`platform-admin/regulatory-credentials/${c.id}/review`, { status: "VERIFIED", notes })} aria-label={`Verify ${c.licence_number}`}>Verify against the regulator</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act(`platform-admin/regulatory-credentials/${c.id}/review`, { status: "REJECTED", notes })} aria-label={`Reject ${c.licence_number}`}>Reject</Button>
        </div>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
    </li>
  );
}

export function ComplianceCase({ id }: { id: number }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["verification-case", id], queryFn: () => internal<VerificationCase>("GET", `platform-admin/verifications/${id}/case`) });
  const reload = () => qc.invalidateQueries({ queryKey: ["verification-case", id] });
  const [status, setStatus] = useState("CHANGES_REQUESTED");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [local, setLocal] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const { act, error, busy } = useAct(reload);

  if (q.error) return <Notice tone="bad">{q.error.message}</Notice>;
  if (q.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  const c = q.data;
  const decided = Boolean(c.verification.decided_at) || done;
  const locked = decided || !c.independent;
  const unapproved = c.documents.filter((d) => d.status !== "APPROVED").length;
  const unverified = c.credentials.filter((x) => x.status !== "VERIFIED").length;

  async function decide() {
    setLocal(null);
    if (status !== "APPROVED" && !message.trim()) return setLocal("Write the message the institution will receive.");
    if (status === "APPROVED" && !confirmed) return setLocal("Confirm that you have reviewed the documents and credentials.");
    if (await act(`platform-admin/verifications/${id}/decide`, { status, decision_notes: notes, message_to_institution: message })) setDone(true);
  }

  const i = c.institution;
  return (
    <div className="space-y-6">
      {!c.independent && <Notice tone="warn">You belong to this institution, so someone else must review it. You can read the case but not decide it.</Notice>}
      {decided && <Notice>This case has been decided{c.verification.decided_at ? ` (${when(c.verification.decided_at)})` : ""}.</Notice>}

      <Card title={i.trading_name || i.legal_name} description={`${i.legal_name}. Status: ${i.status.replace(/_/g, " ").toLowerCase()}.`}>
        <dl className="grid gap-2 text-sm sm:grid-cols-2">
          <div><dt className="text-cool-grey">Registration number</dt><dd>{i.registration_number || "Not given"}</dd></div>
          <div><dt className="text-cool-grey">Regulator and licence</dt><dd>{[i.regulator, i.licence_number].filter(Boolean).join(" ") || "Not given"}</dd></div>
          <div><dt className="text-cool-grey">Registered address</dt><dd>{i.registered_address || "Not given"}</dd></div>
          <div><dt className="text-cool-grey">Contact</dt><dd>{[i.business_email, i.business_phone].filter(Boolean).join(", ") || "Not given"}</dd></div>
          <div><dt className="text-cool-grey">Website</dt><dd>{i.website_url || "Not given"}</dd></div>
        </dl>
      </Card>

      <Card title="Documents" description="Private files. Opening one is recorded in the audit log.">
        {c.documents.length ? <ul className="divide-y divide-border">{c.documents.map((d) => <DocumentReview key={d.id} doc={d} institution={i.id} reload={reload} locked={locked} />)}</ul> : <p className="text-sm text-cool-grey">No documents have been uploaded.</p>}
      </Card>

      <Card title="Regulatory credentials" description="Check each licence with the issuing regulator before verifying it.">
        {c.credentials.length ? <ul className="divide-y divide-border">{c.credentials.map((x) => <CredentialReview key={x.id} c={x} reload={reload} locked={locked} />)}</ul> : <p className="text-sm text-cool-grey">No credentials have been recorded.</p>}
      </Card>

      <Card title="Branches" description="Only a verified branch can publish rates. Decide each one here; this is separate from the institution's decision.">
        <BranchList branches={c.branches ?? []} reload={reload} hideInstitution />
      </Card>

      <Card title="Decision">
        {locked ? <p className="text-sm text-cool-grey">{decided ? "Decided." : "Decision unavailable to you for this institution."}</p> : (
          <div className="space-y-3">
            {status === "APPROVED" && (unapproved > 0 || unverified > 0) && (
              <Notice tone="warn">{unapproved} document(s) are not approved and {unverified} credential(s) are not verified. Approving makes this institution publicly verified.</Notice>
            )}
            <label className="block text-sm font-medium text-navy">Outcome
              <select className={`${select} mt-1`} value={status} onChange={(e) => { setStatus(e.target.value); setConfirmed(false); }}>
                <option value="CHANGES_REQUESTED">Ask for changes</option>
                <option value="APPROVED">Approve</option>
                <option value="REJECTED">Reject</option>
              </select>
            </label>
            <label className="block text-sm font-medium text-navy">Message to the institution {status === "APPROVED" ? "(optional)" : ""}
              <textarea className={`${area} mt-1`} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>
            <label className="block text-sm font-medium text-navy">Internal notes (never shown to the institution)
              <textarea className={`${area} mt-1`} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </label>
            {status === "APPROVED" && (
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1" />
                I have reviewed the documents and checked the credentials with the regulator.
              </label>
            )}
            {(local || error) && <Notice tone="bad">{local ?? error}</Notice>}
            <Button disabled={busy} onClick={decide}>Record decision</Button>
            <p className="text-xs text-cool-grey">A decision is final for this submission, is emailed to the institution, and is recorded with your name.</p>
          </div>
        )}
      </Card>

      <Card title="Trail">
        {c.trail.length ? <ul className="space-y-1 text-sm">{c.trail.map((t, k) => <li key={k}><span className="text-cool-grey">{when(t.at)}</span> {t.action} by {t.actor}</li>)}</ul> : <p className="text-sm text-cool-grey">Nothing yet.</p>}
      </Card>
    </div>
  );
}
