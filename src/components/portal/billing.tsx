"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarX, CreditCard, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Modal, MODAL_CANCEL, MODAL_PRIMARY } from "@/components/ui/modal";
import { INTERVAL_LABEL, PROVIDER_LABEL, SUBSCRIPTION_INFO, type AvailablePlan, type Invoice, type Price, type SubscriptionResponse } from "@/lib/portal/billing";
import { portal, PortalError } from "@/lib/portal/api";
import { Card, Notice, Pill } from "./parts";

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "");
const money = (amount: string, currency: string) => `${Number(amount).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
const INVOICE_TONE = { OPEN: "warn", PAID: "good", VOID: "neutral" } as const;
const INVOICE_LABEL = { OPEN: "Awaiting payment", PAID: "Paid", VOID: "Void" } as const;

export function Billing({ id }: { id: number }) {
  const qc = useQueryClient();
  const base = `institutions/${id}/billing`;
  // Coming back from a provider's page only means "go and look"; the plan changes when Days Rate has the provider's confirmation.
  const [returned, setReturned] = useState<string | null>(null);
  useEffect(() => setReturned(new URLSearchParams(window.location.search).get("payment")), []);
  const current = useQuery({
    queryKey: ["billing", id],
    queryFn: () => portal<SubscriptionResponse>("GET", `${base}/subscription`),
    refetchInterval: (q) => (returned === "returned" && q.state.data?.subscription?.status === "PENDING_PAYMENT" ? 5000 : false),
  });
  const plans = useQuery({ queryKey: ["billing-plans", id], queryFn: () => portal<AvailablePlan[]>("GET", `${base}/plans`) });
  const invoices = useQuery({ queryKey: ["billing-invoices", id], queryFn: () => portal<Invoice[]>("GET", `${base}/invoices`) });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // What the open confirmation dialog is about, if any.
  const [confirm, setConfirm] = useState<{ kind: "plan"; plan: AvailablePlan; price: Price } | { kind: "cancel" } | null>(null);

  async function act(key: string, path: string, body?: unknown, success?: string) {
    setError(null);
    setNotice(null);
    setBusy(key);
    try {
      await portal("POST", `${base}/${path}`, body ?? {});
      await Promise.all([qc.invalidateQueries({ queryKey: ["billing", id] }), qc.invalidateQueries({ queryKey: ["billing-invoices", id] })]);
      if (success) setNotice(success);
    } catch (e) {
      setError(e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(null);
      // The outcome is shown on the page, never in a second dialog.
      setConfirm(null);
    }
  }

  if (current.error) return <Notice tone="bad">{current.error.message}</Notice>;
  if (current.isPending) return <p className="text-sm text-cool-grey">Loading…</p>;

  const sub = current.data.subscription;
  const live = sub && !["CANCELLED", "EXPIRED"].includes(sub.status) ? sub : null;
  const info = sub ? SUBSCRIPTION_INFO[sub.status] : null;
  const open = (invoices.data ?? []).filter((i) => i.status === "OPEN");
  const providers = current.data.payment_providers ?? [];

  async function pay(invoiceId: number, provider: string) {
    setError(null);
    setBusy(`pay${invoiceId}${provider}`);
    try {
      const { url } = await portal<{ url: string }>("POST", `${base}/invoices/${invoiceId}/pay`, { provider });
      window.location.assign(url);
    } catch (e) {
      setError(e instanceof PortalError ? e.message : "Something went wrong. Please try again.");
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <Notice>Subscription fees are what you pay Days Rate for paid features. Days Rate never holds or moves your customers&apos; money, and a subscription never changes your verification or how your rates are compared.</Notice>
      {returned === "returned" && sub?.status === "PENDING_PAYMENT" && <Notice>Thanks. We&apos;re waiting for the payment provider to confirm your payment. This page checks automatically, and your plan starts only once it&apos;s confirmed.</Notice>}
      {returned === "cancelled" && <Notice tone="warn">Payment wasn&apos;t completed, so nothing has changed. You can try again below.</Notice>}
      {error && <Notice tone="bad">{error}</Notice>}
      {notice && <Notice>{notice}</Notice>}

      <Card title="Your plan">
        {sub && info ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-lg font-semibold text-navy">{sub.plan_name}</span>
              <Pill tone={info.tone}>{info.label}</Pill>
              {sub.origin === "CONTRACT" && <Pill>Contract</Pill>}
            </div>
            <p className="text-sm text-cool-grey">{info.help}</p>
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-cool-grey">Price</dt><dd>{money(sub.amount, sub.currency)} per {INTERVAL_LABEL[sub.interval]}</dd></div>
              {sub.status === "TRIAL" && sub.trial_ends_at && <div><dt className="text-cool-grey">Trial ends</dt><dd>{date(sub.trial_ends_at)}</dd></div>}
              {sub.current_period_end && ["ACTIVE", "PAST_DUE"].includes(sub.status) && <div><dt className="text-cool-grey">Paid until</dt><dd>{date(sub.current_period_end)}</dd></div>}
              {sub.status === "PAST_DUE" && sub.grace_until && <div><dt className="text-cool-grey">Features stay on until</dt><dd>{date(sub.grace_until)}</dd></div>}
              {sub.pending_plan && <div><dt className="text-cool-grey">Changes to</dt><dd>{sub.pending_plan} at the end of this period</dd></div>}
            </dl>
            {sub.cancel_at_period_end && <Notice tone="warn">This subscription ends on {date(sub.current_period_end)} and won&apos;t renew.</Notice>}
            {live && sub.origin === "SELF_SERVICE" && (
              <div className="flex flex-wrap gap-2">
                {sub.cancel_at_period_end ? (
                  <Button variant="outline" disabled={busy !== null} onClick={() => act("resume", "subscription/resume", undefined, "Cancellation withdrawn.")}>Keep my subscription</Button>
                ) : (
                  <Button variant="outline" disabled={busy !== null} onClick={() => setConfirm({ kind: "cancel" })}>Cancel subscription</Button>
                )}
              </div>
            )}
            {live && sub.origin === "CONTRACT" && <p className="text-sm text-cool-grey">This is a contract arranged with Days Rate. Contact us to change or end it.</p>}
          </div>
        ) : (
          <p className="text-sm text-cool-grey">You&apos;re on the free plan. Your listing, verification and rate comparison don&apos;t depend on a paid plan.</p>
        )}
      </Card>

      {open.length > 0 && (
        <Card title="Payment due">
          <ul className="space-y-3">
            {open.map((i) => (
              <li key={i.id} className="text-sm">
                <p className="font-medium text-navy">{i.number}: {money(i.amount, i.currency)}, due {date(i.due_at)}</p>
                {providers.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {providers.map((p) => (
                      <Button key={p} size="sm" disabled={busy !== null} onClick={() => pay(i.id, p)}>{PROVIDER_LABEL[p]}</Button>
                    ))}
                  </div>
                )}
                <p className="mt-2 text-cool-grey">
                  {providers.length > 0
                    ? "You'll pay on the provider's page. Your plan updates once Days Rate has confirmed the payment, not when you return."
                    : current.data.online_payment_enabled
                      ? "Pay from the link Days Rate sent you. Your plan updates once Days Rate has confirmed the payment."
                      : "Online payment isn't available yet. Days Rate will send payment details for this invoice, and your plan updates once the payment is confirmed."}
                </p>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {live && !open.length && ["PENDING_PAYMENT", "TRIAL", "ACTIVE", "PAST_DUE"].includes(live.status) && !live.cancel_at_period_end && (
        <Card title="Invoice">
          <p className="mb-3 text-sm text-cool-grey">Ask for the invoice for your next payment. Requesting it doesn&apos;t pay it or change your plan.</p>
          <Button variant="outline" disabled={busy !== null} onClick={() => act("invoice", "invoices/request", undefined, "Invoice created.")}>Request invoice</Button>
        </Card>
      )}

      {!live && (
        <Card title="Choose a plan" description="Paid plans add features. They are optional and never affect how your rates are shown.">
          {plans.error ? <Notice tone="bad">{plans.error.message}</Notice> : !plans.data?.length ? <p className="text-sm text-cool-grey">No paid plans are on offer right now.</p> : (
            <ul className="grid gap-4 sm:grid-cols-2">
              {plans.data.map((p) => (
                <li key={p.code} className="rounded-lg border border-border p-4">
                  <h3 className="font-semibold text-navy">{p.name}</h3>
                  {p.description && <p className="mt-1 text-sm text-cool-grey">{p.description}</p>}
                  <ul className="mt-3 space-y-2">
                    {p.version.prices.map((price: Price) => (
                      <li key={price.id} className="flex items-center justify-between gap-3 text-sm">
                        <span>{money(price.amount, price.currency)} per {INTERVAL_LABEL[price.interval]}</span>
                        <Button size="sm" disabled={busy !== null} aria-label={`Choose ${p.name}, ${INTERVAL_LABEL[price.interval]}ly`} onClick={() => setConfirm({ kind: "plan", plan: p, price })}>Choose</Button>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      <Modal
        open={confirm?.kind === "plan"}
        onClose={() => setConfirm(null)}
        busy={busy !== null}
        size="sm"
        icon={CreditCard}
        title={confirm?.kind === "plan" ? `${confirm.plan.name}, paid ${INTERVAL_LABEL[confirm.price.interval]}ly` : ""}
        description="Your plan starts once Days Rate has confirmed your payment."
        footer={
          confirm?.kind === "plan" && (
            <>
              <button type="button" className={MODAL_CANCEL} disabled={busy !== null} onClick={() => setConfirm(null)}>
                Back
              </button>
              <button
                type="button"
                className={MODAL_PRIMARY}
                disabled={busy !== null}
                onClick={() => act(`p${confirm.price.id}`, "subscription", { price: confirm.price.id }, "Subscription created. It starts once Days Rate has confirmed your payment.")}
              >
                {busy !== null && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Choose {confirm.plan.name}
              </button>
            </>
          )
        }
      >
        {confirm?.kind === "plan" && (
          <div className="space-y-4 text-sm">
            <dl className="divide-y divide-line rounded-lg border border-line px-4">
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-cool-grey">Plan</dt>
                <dd className="font-medium text-ink">{confirm.plan.name}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2">
                <dt className="text-cool-grey">Billed</dt>
                <dd className="font-medium text-ink">Every {INTERVAL_LABEL[confirm.price.interval]}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="font-medium text-ink">Each {INTERVAL_LABEL[confirm.price.interval]}</dt>
                <dd className="figures text-base font-semibold text-navy">{money(confirm.price.amount, confirm.price.currency)}</dd>
              </div>
            </dl>
            <p className="text-xs leading-relaxed text-cool-grey">
              You&apos;ll get an invoice to pay. Paid plans add features; they never change your verification or how your rates are compared. You can cancel from this page.
            </p>
          </div>
        )}
      </Modal>

      <Modal
        open={confirm?.kind === "cancel"}
        onClose={() => setConfirm(null)}
        busy={busy !== null}
        size="sm"
        icon={CalendarX}
        title="Cancel your subscription?"
        description={
          sub?.current_period_end
            ? `It stays active until ${date(sub.current_period_end)}, then won't renew.`
            : "It stays active until the end of this billing period, then won't renew."
        }
        footer={
          <>
            <button type="button" className={MODAL_CANCEL} disabled={busy !== null} onClick={() => setConfirm(null)}>
              Keep it
            </button>
            <button type="button" className={MODAL_PRIMARY} disabled={busy !== null} onClick={() => act("cancel", "subscription/cancel", {}, "Cancellation recorded.")}>
              {busy !== null && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
              Yes, cancel it
            </button>
          </>
        }
      >
        <p className="text-sm text-ink">You can change your mind until then with &ldquo;Keep my subscription&rdquo; on this page. Your listing and verification don&apos;t change.</p>
      </Modal>

      <Card title="Invoices">
        {invoices.error ? <Notice tone="bad">{invoices.error.message}</Notice> : !invoices.data?.length ? <p className="text-sm text-cool-grey">No invoices yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="text-cool-grey"><th className="py-2 pr-4 font-medium">Number</th><th className="pr-4 font-medium">Amount</th><th className="pr-4 font-medium">Issued</th><th className="pr-4 font-medium">Status</th></tr></thead>
              <tbody>
                {invoices.data.map((i) => (
                  <tr key={i.id} className="border-t border-border">
                    <td className="py-2 pr-4">{i.number}</td>
                    <td className="pr-4">{money(i.amount, i.currency)}</td>
                    <td className="pr-4">{date(i.issued_at)}</td>
                    <td className="pr-4"><Pill tone={INVOICE_TONE[i.status]}>{INVOICE_LABEL[i.status]}</Pill>{i.status === "PAID" && i.paid_at ? <span className="ml-2 text-cool-grey">{date(i.paid_at)}</span> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
