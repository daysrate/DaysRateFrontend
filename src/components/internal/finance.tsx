"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { internal, PortalError } from "@/lib/portal/api";
import type { AdminInvoice, Page, PaymentEvent } from "@/lib/internal/types";
import { Card, Notice, Pill } from "@/components/portal/parts";
import { day, rowsOf, when } from "./use-internal";

const field = "rounded-lg border border-border bg-white px-3 py-2 text-sm";
const money = (a: string, c: string) => `${Number(a).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${c}`;
const INV_TONE = { OPEN: "warn", PAID: "good", VOID: "neutral" } as const;
const OUT_TONE = { APPLIED: "good", IGNORED: "neutral", REJECTED: "bad", REVIEW: "warn" } as const;

function InvoiceRow({ inv, reload }: { inv: AdminInvoice; reload: () => Promise<unknown> }) {
  const [mode, setMode] = useState<null | "pay" | "void">(null);
  const [reference, setReference] = useState("");
  const [via, setVia] = useState("bank_transfer");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    const [path, body] = mode === "pay" ? [`record-payment`, { reference, via }] : [`void`, { reason }];
    if (mode === "pay" && !reference.trim()) return setError("Enter the bank or contract reference.");
    if (mode === "void" && !reason.trim()) return setError("Give a reason.");
    setBusy(true);
    try {
      await internal("POST", `platform-admin/commercial/invoices/${inv.id}/${path}`, body);
      setMode(null);
      await reload();
    } catch (e) {
      setError(e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="space-y-2 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-medium text-navy">{inv.number}: {inv.institution_name}</p>
          <p className="text-sm text-cool-grey">{money(inv.amount, inv.currency)}, due {day(inv.due_at)}{inv.paid_at ? `, paid ${day(inv.paid_at)} via ${inv.paid_via} (${inv.payment_reference})` : ""}{inv.void_reason ? `, void: ${inv.void_reason}` : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          <Pill tone={INV_TONE[inv.status]}>{inv.status === "OPEN" ? "Awaiting payment" : inv.status === "PAID" ? "Paid" : "Void"}</Pill>
          {inv.status === "OPEN" && !mode && (
            <>
              <Button size="sm" onClick={() => setMode("pay")} aria-label={`Record payment for ${inv.number}`}>Record payment</Button>
              <Button size="sm" variant="outline" onClick={() => setMode("void")} aria-label={`Void ${inv.number}`}>Void</Button>
            </>
          )}
        </div>
      </div>
      {mode && (
        <div className="flex flex-wrap items-start gap-2">
          {mode === "pay" ? (
            <>
              <input aria-label="Payment reference" className={field} placeholder="Bank or contract reference" value={reference} onChange={(e) => setReference(e.target.value)} />
              <select aria-label="How it was paid" className={field} value={via} onChange={(e) => setVia(e.target.value)}>
                <option value="bank_transfer">Bank transfer</option>
                <option value="contract">Contract</option>
                <option value="other">Other</option>
              </select>
            </>
          ) : (
            <input aria-label="Reason for voiding" className={field} placeholder="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          )}
          <Button size="sm" disabled={busy} onClick={submit}>{mode === "pay" ? "Confirm payment received" : "Confirm void"}</Button>
          <Button size="sm" variant="outline" onClick={() => { setMode(null); setError(null); }}>Cancel</Button>
        </div>
      )}
      {error && <Notice tone="bad">{error}</Notice>}
    </li>
  );
}

function Invoices() {
  const qc = useQueryClient();
  const [status, setStatus] = useState("OPEN");
  const key = ["admin-invoices", status];
  const q = useQuery({ queryKey: key, queryFn: async () => rowsOf(await internal<Page<AdminInvoice>>("GET", `platform-admin/commercial/invoices${status ? `?status=${status}` : ""}`)) });
  return (
    <Card title="Invoices" description="Recording a payment activates or renews the subscription and is logged under your name. Only do it once the money is in the bank.">
      <label className="mb-3 inline-flex items-center gap-2 text-sm">Show
        <select className={field} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Invoice status">
          <option value="OPEN">Awaiting payment</option>
          <option value="PAID">Paid</option>
          <option value="VOID">Void</option>
          <option value="">All</option>
        </select>
      </label>
      {q.error ? <Notice tone="bad">{q.error.message}</Notice> : q.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : !q.data.length ? <p className="text-sm text-cool-grey">No invoices.</p> : (
        <ul className="divide-y divide-border">{q.data.map((i) => <InvoiceRow key={i.id} inv={i} reload={() => qc.invalidateQueries({ queryKey: ["admin-invoices"] })} />)}</ul>
      )}
    </Card>
  );
}

function Events() {
  const [outcome, setOutcome] = useState("REVIEW");
  const q = useQuery({ queryKey: ["payment-events", outcome], queryFn: async () => rowsOf(await internal<Page<PaymentEvent>>("GET", `platform-admin/commercial/payment-events${outcome ? `?outcome=${outcome}` : ""}`)) });
  return (
    <Card title="Payments reported by providers" description="Anything marked Needs review was not applied automatically: a wrong amount, a payment on a void or already-paid invoice, or on a suspended plan. Decide it with the provider, and refund if due.">
      <label className="mb-3 inline-flex items-center gap-2 text-sm">Show
        <select className={field} value={outcome} onChange={(e) => setOutcome(e.target.value)} aria-label="Outcome">
          <option value="REVIEW">Needs review</option>
          <option value="REJECTED">Rejected</option>
          <option value="APPLIED">Applied</option>
          <option value="IGNORED">Ignored</option>
          <option value="">All</option>
        </select>
      </label>
      {q.error ? <Notice tone="bad">{q.error.message}</Notice> : q.isPending ? <p className="text-sm text-cool-grey">Loading…</p> : !q.data.length ? <p className="text-sm text-cool-grey">Nothing here.</p> : (
        <ul className="divide-y divide-border">
          {q.data.map((e) => (
            <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
              <div>
                <p className="font-medium text-navy">{e.provider}: {e.kind} {e.invoice_number ? `for ${e.invoice_number}` : ""}</p>
                <p className="text-cool-grey">{when(e.received_at)}. {e.detail}</p>
              </div>
              <Pill tone={OUT_TONE[e.outcome]}>{e.outcome === "REVIEW" ? "Needs review" : e.outcome.toLowerCase()}</Pill>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function FinanceDesk() {
  return (
    <div className="space-y-6">
      <Events />
      <Invoices />
    </div>
  );
}
