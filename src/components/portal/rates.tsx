"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Field, FormError, inputClass } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatAge, formatDecimal, formatMoney, previewPayout, subtractDecimal } from "@/lib/format";
import { ordinal, payoutOn1000, percentChange, rankAmong, RANK_AMOUNT } from "@/lib/portal/standing";
import { DELIVERY_METHOD_LABELS } from "@/lib/labels";
import { DELIVERY_METHODS } from "@/lib/api/types";
import { portal, PortalError, rows, type Page } from "@/lib/portal/api";
import { cn } from "@/lib/utils";
import type { Branch, OwnQuotation } from "@/lib/portal/types";
import { useMarket, useOwnRates } from "./live-rates";
import { Card, Notice, Pill } from "./parts";
import { useCurrencies, useInstitution } from "./use-portal";

const DECIMAL = /^\d+(\.\d+)?$/;
type Shown = { label: string; tone: "good" | "bad" | "warn" | "neutral" };

/** What each submitted rate is doing now, in the board's words. */
export function historyStatus(rows: OwnQuotation[], now = Date.now()): Map<number, Shown> {
  const seen = new Set<string>();
  const out = new Map<number, Shown>();
  for (const q of rows) {
    // rows are newest first: the first accepted rate per pair, branch and method is the one in use.
    const key = `${q.pair}|${q.branch ?? ""}|${q.delivery_method}`;
    if (q.status === "REJECTED") out.set(q.id, { label: "Rejected", tone: "bad" });
    else if (q.status === "UNDER_REVIEW") out.set(q.id, { label: "Held for review", tone: "warn" });
    else if (q.status === "STALE") out.set(q.id, { label: "Stale", tone: "neutral" });
    else if (seen.has(key)) out.set(q.id, { label: "Replaced", tone: "neutral" });
    else {
      const left = q.stale_at ? new Date(q.stale_at).getTime() - now : null;
      out.set(
        q.id,
        left !== null && left <= 0
          ? { label: "Stale", tone: "neutral" }
          : left !== null && left < 3600_000
            ? { label: `Stale ${formatAge(q.stale_at!, now)}`, tone: "warn" }
            : { label: "Live", tone: "good" },
      );
    }
    if (q.status === "CURRENT") seen.add(key);
  }
  return out;
}

export function Rates({ id }: { id: number }) {
  const qc = useQueryClient();
  const inst = useInstitution(id);
  const currencies = useCurrencies();
  const branches = useQuery({ queryKey: ["branches", id], queryFn: async () => rows(await portal<Page<Branch>>("GET", `institutions/${id}/branches`)) });
  const history = useOwnRates(id);

  const verified = (branches.data ?? []).filter((b) => b.status === "VERIFIED" && b.is_active);
  const blank = { branch: "", pair_base: "USD", pair_quote: "NGN", buy_rate: "", sell_rate: "", fixed_fee: "0", variable_fee_bps: "0", delivery_method: "BANK_DEPOSIT", quote_type: "INDICATIVE" };
  const [v, setV] = useState(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));
  const codes = (currencies.data ?? []).filter((c) => c.is_active).map((c) => c.code);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDone(null);
    setGeneral(null);
    const errs: Record<string, string> = {};
    const branchId = v.branch || (verified.length === 1 ? String(verified[0].id) : "");
    if (!branchId) errs.branch = "Choose a branch";
    if (v.pair_base === v.pair_quote) errs.pair_quote = "Choose two different currencies";
    if (!v.buy_rate && !v.sell_rate) errs.sell_rate = "Enter a buy rate, a sell rate, or both";
    for (const k of ["buy_rate", "sell_rate"] as const) if (v[k] && (!DECIMAL.test(v[k]) || Number(v[k]) <= 0)) errs[k] = "Enter a positive number";
    if (!DECIMAL.test(v.fixed_fee)) errs.fixed_fee = "Enter 0 or a positive amount";
    if (!/^\d+$/.test(v.variable_fee_bps)) errs.variable_fee_bps = "Enter whole basis points, for example 50";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setPending(true);
    try {
      await portal("POST", `institutions/${id}/branches/${branchId}/rates`, {
        pair_base: v.pair_base, pair_quote: v.pair_quote, buy_rate: v.buy_rate || null, sell_rate: v.sell_rate || null,
        fixed_fee: v.fixed_fee, variable_fee_bps: Number(v.variable_fee_bps), delivery_method: v.delivery_method, quote_type: v.quote_type,
      });
      await qc.invalidateQueries({ queryKey: ["own-rates", id] });
      setDone("Rate submitted. Its status is shown in your history below; only rates that pass our checks appear in comparisons.");
      setV({ ...v, buy_rate: "", sell_rate: "" });
    } catch (err) {
      if (err instanceof PortalError) {
        const mapped: Record<string, string> = {};
        for (const k of Object.keys(blank)) {
          const m = err.field(k);
          if (m) mapped[k] = m;
        }
        setErrors(mapped);
        if (!Object.keys(mapped).length) setGeneral(err.message);
      } else setGeneral("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const unverifiedInstitution = inst.data && inst.data.status !== "VERIFIED";
  const statuses = historyStatus(history.data ?? []);

  return (
    <div className="space-y-6">
      {unverifiedInstitution && <Notice tone="warn">Your institution isn&apos;t verified yet, so rates can&apos;t be published. Finish verification first.</Notice>}
      {!unverifiedInstitution && branches.data && verified.length === 0 && <Notice tone="warn">You need at least one verified, open branch before you can publish rates.</Notice>}

      <Card title="Publish a rate" description="Replaces your current rate for this pair and branch. Rates are checked against market movement before they're shown.">
        <form noValidate aria-label="Submit a rate" onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="rate_branch" label="Branch" error={errors.branch}>
              <NativeSelect id="rate_branch" value={v.branch || (verified.length === 1 ? String(verified[0].id) : "")} onChange={set("branch")} aria-invalid={!!errors.branch}>
                <option value="">Choose a branch</option>
                {verified.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </NativeSelect>
            </Field>
            <Field id="delivery_method" label="Delivery method">
              <NativeSelect id="delivery_method" value={v.delivery_method} onChange={set("delivery_method")}>
                {DELIVERY_METHODS.map((m) => <option key={m} value={m}>{DELIVERY_METHOD_LABELS[m]}</option>)}
              </NativeSelect>
            </Field>
            <Field id="pair_base" label="You send (base currency)">
              <NativeSelect id="pair_base" value={v.pair_base} onChange={set("pair_base")}>
                {(codes.length ? codes : [v.pair_base]).map((c) => <option key={c}>{c}</option>)}
              </NativeSelect>
            </Field>
            <Field id="pair_quote" label="Customer receives (quote currency)" error={errors.pair_quote}>
              <NativeSelect id="pair_quote" value={v.pair_quote} onChange={set("pair_quote")} aria-invalid={!!errors.pair_quote}>
                {(codes.length ? codes : [v.pair_quote]).map((c) => <option key={c}>{c}</option>)}
              </NativeSelect>
            </Field>
            <Field id="sell_rate" label="Sell rate" hint={`${v.pair_quote} per 1 ${v.pair_base} you give the customer`} error={errors.sell_rate}>
              <Input id="sell_rate" inputMode="decimal" className={inputClass} aria-invalid={!!errors.sell_rate} value={v.sell_rate} onChange={set("sell_rate")} />
            </Field>
            <Field id="buy_rate" label="Buy rate" hint={`Optional. For customers selling ${v.pair_quote} to you`} error={errors.buy_rate}>
              <Input id="buy_rate" inputMode="decimal" className={inputClass} aria-invalid={!!errors.buy_rate} value={v.buy_rate} onChange={set("buy_rate")} />
            </Field>
            <Field id="fixed_fee" label="Fixed fee" hint={`In ${v.pair_base}, per transfer`} error={errors.fixed_fee}>
              <Input id="fixed_fee" inputMode="decimal" className={inputClass} aria-invalid={!!errors.fixed_fee} value={v.fixed_fee} onChange={set("fixed_fee")} />
            </Field>
            <Field id="variable_fee_bps" label="Percentage fee" hint="Basis points: 50 = 0.5%" error={errors.variable_fee_bps}>
              <Input id="variable_fee_bps" inputMode="numeric" className={inputClass} aria-invalid={!!errors.variable_fee_bps} value={v.variable_fee_bps} onChange={set("variable_fee_bps")} />
            </Field>
            <Field
              id="quote_type"
              label="Quote type"
              hint={v.quote_type === "EXECUTABLE" ? "You will honour it for customers who arrive while it's live" : "A guide; you confirm the rate at checkout"}
            >
              <NativeSelect id="quote_type" value={v.quote_type} onChange={set("quote_type")}>
                <option value="INDICATIVE">Indicative</option>
                <option value="EXECUTABLE">Executable</option>
              </NativeSelect>
            </Field>
          </div>
          <RatePreview values={v} own={history.data ?? []} />
          {general && <FormError>{general}</FormError>}
          {done && <Notice>{done}</Notice>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Publish rate
          </Button>
        </form>
      </Card>

      <Card title="Rate history" description="Everything you've submitted, newest first.">
        {history.isPending && <p className="text-sm text-cool-grey">Loading…</p>}
        {history.error && <Notice tone="bad">{history.error.message}</Notice>}
        {history.data && history.data.length === 0 && <p className="text-sm text-cool-grey">No rates submitted yet.</p>}
        {history.data && history.data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-cool-grey">
                <tr>
                  <th className="py-2 pr-3">When</th><th className="pr-3">Pair</th><th className="pr-3 text-right">Sell</th><th className="pr-3 text-right">Buy</th><th className="pr-3">Fees</th><th className="pr-3">Type</th><th className="pr-3">Branch</th><th>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.data.map((q) => {
                  const shown = statuses.get(q.id) ?? { label: q.status, tone: "neutral" as const };
                  return (
                    <tr key={q.id}>
                      <td className="py-2 pr-3 whitespace-nowrap">{new Date(q.rate_timestamp).toLocaleString()}</td>
                      <td className="pr-3 whitespace-nowrap">{q.pair.replace("/", " → ")}</td>
                      <td className="pr-3 text-right figures">{q.sell_rate ? formatDecimal(q.sell_rate, 2) : "—"}</td>
                      <td className="pr-3 text-right figures">{q.buy_rate ? formatDecimal(q.buy_rate, 2) : "—"}</td>
                      <td className="pr-3 figures whitespace-nowrap">
                        {formatMoney(q.fixed_fee, q.pair.split("/")[0])} + {q.variable_fee_bps} bp
                      </td>
                      <td className="pr-3">{q.quote_type === "EXECUTABLE" ? "Executable" : "Indicative"}</td>
                      <td className="pr-3 text-cool-grey">{q.branch_name ?? "—"}</td>
                      <td>
                        <Pill tone={shown.tone}>{shown.label}</Pill>
                        {q.rejection_reason && <span className="ml-2 text-xs text-cool-grey">{q.rejection_reason}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

type PreviewValues = { pair_base: string; pair_quote: string; sell_rate: string; fixed_fee: string; variable_fee_bps: string; delivery_method: string; quote_type: string };

/**
 * What a customer sending 1,000 would see at this rate, where it would rank
 * against other providers' live rates right now, and how far it is from
 * your own live rate for the pair. All figures exact; nothing is published
 * until the form is submitted.
 */
export function RatePreview({ values, own }: { values: PreviewValues; own: OwnQuotation[] }) {
  const pair = `${values.pair_base}/${values.pair_quote}`;
  const market = useMarket(values.sell_rate ? [pair] : []).get(pair);
  if (!values.sell_rate) return null;
  const amount = RANK_AMOUNT;
  const payout = previewPayout(amount, values.fixed_fee, values.variable_fee_bps, values.sell_rate);
  const bps = Number(values.variable_fee_bps) || 0;
  const variable = `${Math.floor(bps / 10)}.${bps % 10}`; // 1,000 × bps / 10 000
  const totalFee = subtractDecimal(values.fixed_fee || "0", `-${variable}`);
  const converted = totalFee ? subtractDecimal(amount, totalFee) : null;

  const mine = own.find((q) => q.pair === pair && q.status === "CURRENT" && q.delivery_method === values.delivery_method);
  const sources = new Set(own.map((q) => q.source_name));
  const others = (market ?? []).filter((o) => !sources.has(o.source_name)).map(payoutOn1000);
  const rank = payout && market ? rankAmong(payout, others) : null;
  const myRate = mine?.sell_rate ?? null;
  const diff = myRate ? percentChange(values.sell_rate, myRate) : null;

  return (
    <div aria-live="polite" className="space-y-3 rounded-lg border border-line bg-surface px-4 py-3">
      <p className="text-xs font-semibold uppercase tracking-wide text-cool-grey">Preview · what a customer sees</p>
      {payout ? (
        <>
          <div>
            <p className="text-sm text-ink">
              Sending <span className="figures font-semibold">{formatMoney(amount, values.pair_base)}</span>
            </p>
            <p className="figures text-2xl font-semibold text-navy">{formatMoney(payout, values.pair_quote)}</p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
            <dt className="text-cool-grey">Fee</dt>
            <dd className="figures text-right">{totalFee ? `− ${formatMoney(totalFee, values.pair_base)}` : "—"}</dd>
            <dt className="text-cool-grey">Converted</dt>
            <dd className="figures text-right">
              {converted ? `${formatDecimal(converted, 2)} × ${formatDecimal(values.sell_rate, 2)}` : "—"}
            </dd>
          </dl>
          {rank && (
            <p className="text-sm font-semibold text-navy">
              Would rank {ordinal(rank.rank)} of {rank.of} by payout
              <span className="block text-xs font-normal text-cool-grey">Ranking uses other providers&apos; live rates right now, and can change as they publish.</span>
            </p>
          )}
          {diff !== null && Math.abs(Number(diff)) >= 0.01 && (
            <p className={cn("rounded-md px-3 py-2 text-sm", Math.abs(Number(diff)) >= 2 ? "bg-pale-gold text-ink" : "bg-white text-ink")}>
              <strong>Check before you publish:</strong> this is {diff.replace("-", "")}% {diff.startsWith("-") ? "below" : "above"} your live{" "}
              {values.pair_base} → {values.pair_quote} rate.
              {values.quote_type === "EXECUTABLE" && " Executable rates must be honoured."}
            </p>
          )}
        </>
      ) : (
        <p className="text-sm text-ink">Check the rate and fees: they don&apos;t give a payout for a {formatMoney(amount, values.pair_base)} transfer.</p>
      )}
      <p className="text-xs text-cool-grey">Worked out with Days Rate&apos;s standard fee formula. Customers see the figure the comparison engine calculates.</p>
    </div>
  );
}
