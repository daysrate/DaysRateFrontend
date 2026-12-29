"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { internal } from "@/lib/portal/api";
import type { AdminBranch, Page } from "@/lib/internal/types";
import { Card, Notice, Pill } from "@/components/portal/parts";
import { useAct, when } from "./use-internal";

const field = "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm";
const tone = (s: string) => (s === "VERIFIED" ? "good" : s === "REJECTED" || s === "SUSPENDED" ? "bad" : "info");
const label = (s: string) => s.replace(/_/g, " ").toLowerCase();

/** One branch and the decisions open to the reviewer. Verifying needs nothing more; rejecting or suspending needs a reason the institution is shown. */
function BranchRow({ b, reload, hideInstitution }: { b: AdminBranch; reload: () => Promise<unknown>; hideInstitution?: boolean }) {
  const [reason, setReason] = useState("");
  const [local, setLocal] = useState<string | null>(null);
  const { act, error, busy } = useAct(reload);
  const canVerify = b.status !== "VERIFIED";
  const canReject = b.status === "PENDING" || b.status === "UNDER_REVIEW";
  const canSuspend = b.status === "VERIFIED";

  async function decide(status: "VERIFIED" | "REJECTED" | "SUSPENDED") {
    if (status !== "VERIFIED" && !reason.trim()) return setLocal("Say why, so the institution knows what to fix.");
    setLocal(null);
    if (await act(`platform-admin/branches/${b.id}/status`, { status, reason })) setReason("");
  }

  return (
    <li className="space-y-2 py-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="font-medium text-navy">{b.name}</span>
        {b.code && <span className="text-xs text-cool-grey">{b.code}</span>}
        <Pill tone={tone(b.status)}>{label(b.status)}</Pill>
        {!b.is_active && <Pill tone="warn">switched off</Pill>}
      </div>
      <p className="text-sm text-cool-grey">
        {[b.address_line1, b.city, b.state_region, b.country_name].filter(Boolean).join(", ") || "No address given"}
        {b.phone ? ` · ${b.phone}` : ""}{b.email ? ` · ${b.email}` : ""}
      </p>
      <p className="text-xs text-cool-grey">
        {!hideInstitution && <>{b.institution_name} · </>}Added {when(b.created_at)}{b.services.length ? ` · ${b.services.map(label).join(", ")}` : ""}
      </p>
      {b.status !== "VERIFIED" && b.institution_status !== "VERIFIED" && (
        <p className="text-xs text-cool-grey">The institution is {label(b.institution_status)}, so this branch will not appear publicly until the institution is verified too.</p>
      )}
      {!b.can_decide ? (
        <Notice tone="warn">You belong to this institution, so someone else must decide on its branches.</Notice>
      ) : (
        <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start">
          <input aria-label={`Reason for ${b.name}`} className={field} placeholder="Reason (needed to reject or suspend; shown to the institution)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            {canVerify && <Button size="sm" disabled={busy} onClick={() => decide("VERIFIED")} aria-label={`Verify ${b.name}`}>Verify</Button>}
            {canReject && <Button size="sm" variant="outline" disabled={busy} onClick={() => decide("REJECTED")} aria-label={`Reject ${b.name}`}>Reject</Button>}
            {canSuspend && <Button size="sm" variant="outline" disabled={busy} onClick={() => decide("SUSPENDED")} aria-label={`Suspend ${b.name}`}>Suspend</Button>}
          </div>
        </div>
      )}
      {(local || error) && <Notice tone="bad">{local ?? error}</Notice>}
    </li>
  );
}

export function BranchList({ branches, reload, hideInstitution }: { branches: AdminBranch[]; reload: () => Promise<unknown>; hideInstitution?: boolean }) {
  if (!branches.length) return <p className="text-sm text-cool-grey">No branches.</p>;
  return <ul className="divide-y divide-border">{branches.map((b) => <BranchRow key={b.id} b={b} reload={reload} hideInstitution={hideInstitution} />)}</ul>;
}

const STATUSES = [
  ["PENDING", "Pending"],
  ["UNDER_REVIEW", "Under review"],
  ["VERIFIED", "Verified"],
  ["REJECTED", "Rejected"],
  ["SUSPENDED", "Suspended"],
  ["", "All"],
] as const;

/** Every branch by status, so new ones are found, including those added after an institution was verified. */
export function BranchQueue() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("PENDING");
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const key = ["admin-branches", status, term, page];
  const q = useQuery({
    queryKey: key,
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page) });
      if (status) params.set("status", status);
      if (term) params.set("search", term);
      return internal<Page<AdminBranch>>("GET", `platform-admin/branches?${params}`);
    },
  });
  const reload = () => qc.invalidateQueries({ queryKey: ["admin-branches"] });
  const rows = Array.isArray(q.data) ? q.data : (q.data?.results ?? []);
  const count = Array.isArray(q.data) ? rows.length : (q.data?.count ?? 0);
  const paged = q.data && !Array.isArray(q.data) ? q.data : null;

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setTerm(search.trim()); setPage(1); }} role="search" aria-label="Filter branches">
        <label className="text-sm font-medium text-navy">Status
          <select className={`${field} mt-1`} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            {STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-navy">Search
          <input className={`${field} mt-1`} placeholder="Branch, city or institution" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <Button type="submit" size="sm" variant="outline">Search</Button>
      </form>
      {q.error ? <Notice tone="bad">{q.error.message}</Notice> : q.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : (
        <Card title="Branches" description={`${count} ${count === 1 ? "branch" : "branches"}. Verifying a branch lets it publish rates; the decision is recorded with your name.`}>
          {rows.length ? <BranchList branches={rows} reload={reload} /> : <p className="text-sm text-cool-grey">Nothing here.</p>}
          {paged && (paged.next || paged.previous) && (
            <div className="mt-4 flex gap-3">
              <Button size="sm" variant="outline" disabled={!paged.previous} onClick={() => setPage((p) => p - 1)}>Previous</Button>
              <Button size="sm" variant="outline" disabled={!paged.next} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
