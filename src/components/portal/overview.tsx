"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Circle } from "lucide-react";

import { formatAge, formatDate, formatDecimal } from "@/lib/format";
import { portal, rows, type Page } from "@/lib/portal/api";
import type { SubscriptionResponse } from "@/lib/portal/billing";
import { ordinal } from "@/lib/portal/standing";
import { STATUS_INFO, type Branch, type Credential, type InstitutionDocument } from "@/lib/portal/types";
import { cn } from "@/lib/utils";
import { liveRows, useMarket, useOwnRates, type LiveRow } from "./live-rates";
import { Card, Notice } from "./parts";
import { useInstitution, useVerification } from "./use-portal";

const pairLabel = (pair: string) => pair.replace("/", " → ");

function Freshness({ row }: { row: LiveRow }) {
  if (row.stale || !row.live) return <span className="font-medium text-loss">{row.stale ? "Stale" : "Not shown"}</span>;
  const left = row.quote.stale_at ? new Date(row.quote.stale_at).getTime() - Date.now() : null;
  const soon = left !== null && left < 60 * 60 * 1000;
  return <span className={cn("font-medium", soon ? "text-gold-deep" : "text-gain")}>{soon && row.quote.stale_at ? `Stale ${formatAge(row.quote.stale_at)}` : "Live"}</span>;
}

function LiveRates({ id }: { id: number }) {
  const own = useOwnRates(id);
  const pairs = [...new Set((own.data ?? []).filter((q) => q.status === "CURRENT").map((q) => q.pair))];
  const market = useMarket(pairs);
  if (own.isPending) return null;
  const list = liveRows(own.data ?? [], market);
  const hour = 60 * 60 * 1000;
  const warn = list.filter((r) => r.stale || (r.quote.stale_at && new Date(r.quote.stale_at).getTime() - Date.now() < hour));

  return (
    <>
      {warn.map((r) => (
        <div key={r.quote.id} role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-gold/40 bg-pale-gold px-4 py-3 text-sm text-ink">
          <span className="font-semibold text-gold-deep">Action needed</span>
          <span className="flex-1">
            Your <strong>{pairLabel(r.quote.pair)}</strong> rate{" "}
            {r.stale ? (
              <>went stale {r.quote.stale_at && <time dateTime={r.quote.stale_at}>{formatAge(r.quote.stale_at)}</time>}. It is left out of comparisons until you publish again.</>
            ) : (
              <>
                goes stale <time dateTime={r.quote.stale_at!}>{formatAge(r.quote.stale_at!)}</time>. After that it is left out of comparisons until you publish again.
              </>
            )}
          </span>
          <Link href={`/portal/${id}/rates`} className="font-semibold text-brand-blue hover:text-navy">
            Update rate →
          </Link>
        </div>
      ))}
      <Card
        title="Your live rates"
        action={
          <Link href={`/portal/${id}/rates`} className="text-sm font-semibold text-brand-blue hover:text-navy">
            Manage rates →
          </Link>
        }
      >
        {list.length === 0 ? (
          <p className="text-sm text-cool-grey">You have no accepted rates right now. Publish one to appear in comparisons.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="text-xs uppercase text-cool-grey">
                <tr>
                  <th className="py-2 pr-3 font-medium">Pair</th>
                  <th className="pr-3 text-right font-medium">Your rate</th>
                  <th className="pr-3 text-right font-medium">Best on site</th>
                  <th className="pr-3 font-medium">Your rank today</th>
                  <th className="pr-3 font-medium">Branch</th>
                  <th className="font-medium">Freshness</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((r) => {
                  const rate = r.quote.sell_rate ?? r.quote.mid_rate ?? r.quote.buy_rate;
                  return (
                    <tr key={r.quote.id}>
                      <td className="py-2.5 pr-3 font-medium text-navy">{pairLabel(r.quote.pair)}</td>
                      <td className="figures pr-3 text-right">{rate ? formatDecimal(rate, 2) : "—"}</td>
                      <td className="figures pr-3 text-right text-cool-grey">{r.bestRate ? formatDecimal(r.bestRate, 2) : "—"}</td>
                      <td className="pr-3">{r.rank && r.live ? `${ordinal(r.rank.rank)} of ${r.rank.of} by payout` : "—"}</td>
                      <td className="pr-3 text-cool-grey">{r.quote.branch_name ?? "—"}</td>
                      <td>
                        <Freshness row={r} />
                        <span className="block text-xs text-cool-grey">
                          <time dateTime={r.quote.rate_timestamp}>{formatAge(r.quote.rate_timestamp)}</time>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-cool-grey">Rank compares what a customer sending 1,000 would receive from each provider&apos;s live rate right now, after fees.</p>
          </div>
        )}
      </Card>
    </>
  );
}

function Plan({ id }: { id: number }) {
  const sub = useQuery({ queryKey: ["billing", id], queryFn: () => portal<SubscriptionResponse>("GET", `institutions/${id}/billing/subscription`) });
  const s = sub.data?.subscription;
  return (
    <Card title="Plan">
      <p className="text-sm text-ink">
        {s ? (
          <>
            {s.plan_name}
            {s.current_period_end && <> · {s.cancel_at_period_end ? "ends" : "renews"} {formatDate(s.current_period_end)}</>}
          </>
        ) : sub.isSuccess ? (
          "No paid plan on this account."
        ) : (
          "—"
        )}
      </p>
      <Link href={`/portal/${id}/billing`} className="mt-2 inline-block text-sm font-semibold text-brand-blue hover:text-navy">
        Billing →
      </Link>
    </Card>
  );
}

export function Overview({ id }: { id: number }) {
  const inst = useInstitution(id);
  const verification = useVerification(id);
  const docs = useQuery({ queryKey: ["documents", id], queryFn: async () => rows(await portal<Page<InstitutionDocument>>("GET", `institutions/${id}/documents`)) });
  const creds = useQuery({ queryKey: ["credentials", id], queryFn: async () => rows(await portal<Page<Credential>>("GET", `institutions/${id}/regulatory-credentials`)) });
  const branches = useQuery({ queryKey: ["branches", id], queryFn: async () => rows(await portal<Page<Branch>>("GET", `institutions/${id}/branches`)) });

  if (!inst.data) return null;
  const i = inst.data;
  const info = STATUS_INFO[i.status];
  const listed = i.status === "VERIFIED";
  const open = (branches.data ?? []).filter((b) => b.status === "VERIFIED" && b.is_active).length;
  const waiting = (branches.data ?? []).filter((b) => b.status === "PENDING" || b.status === "UNDER_REVIEW").length;
  const verifiedBranches = (branches.data ?? []).filter((b) => b.status === "VERIFIED").length;

  const steps = [
    { done: !!(i.registration_number && i.business_email && i.registered_address), label: "Complete your company profile", href: "profile" },
    { done: (creds.data?.length ?? 0) > 0, label: "Add your regulatory licence or registration", href: "verification" },
    { done: (docs.data?.length ?? 0) > 0, label: "Upload supporting documents", href: "verification" },
    { done: i.status !== "DRAFT" && i.status !== "PENDING_SUBMISSION", label: "Submit for verification", href: "verification" },
    { done: i.status === "VERIFIED", label: "Get verified by Days Rate compliance", href: "verification" },
    { done: (branches.data?.length ?? 0) > 0, label: "Add your branches", href: "branches" },
    { done: verifiedBranches > 0, label: "Have at least one branch verified", href: "branches" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/institutions/${i.slug}`} className="text-sm font-medium text-brand-blue hover:text-navy">
          View public profile ↗
        </Link>
        {listed && (
          <Link href={`/portal/${id}/rates`} className="rounded-lg bg-brand-blue px-4 py-2 text-sm font-semibold text-white hover:bg-navy">
            Publish rates
          </Link>
        )}
      </div>

      <Card>
        <p className="flex items-center gap-2 text-base font-semibold text-navy">
          <span aria-hidden="true" className={cn("size-2.5 rounded-full", listed ? "bg-gain" : "bg-gold")} />
          {listed ? "Listed" : info?.label}
        </p>
        <p className="mt-1 text-sm text-ink">{listed ? "Your rates are live on Days Rate." : info?.help}</p>
        {listed && i.verified_at && <p className="mt-0.5 text-sm text-cool-grey">Verified {formatDate(i.verified_at)}.</p>}
        {verification.data?.message_to_institution && (
          <div className="mt-3">
            <Notice tone="warn">Message from compliance: {verification.data.message_to_institution}</Notice>
          </div>
        )}
      </Card>

      {listed && <LiveRates id={id} />}

      {!listed && (
        <Card title="Getting listed" description="Rates only appear in comparisons once your institution and the branch publishing them are verified.">
          <ol className="space-y-2">
            {steps.map((s) => (
              <li key={s.label} className="flex items-center gap-2 text-sm">
                {s.done ? <CheckCircle2 className="size-4 text-green-700" aria-label="Done" /> : <Circle className="size-4 text-cool-grey" aria-label="To do" />}
                <Link href={`/portal/${id}/${s.href}`} className={s.done ? "text-cool-grey" : "font-medium text-brand-blue hover:underline"}>
                  {s.label}
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <Card title="Branches">
          <p className="text-sm text-ink">
            <span className="figures text-2xl font-semibold text-navy">{open}</span> verified and open
            {waiting > 0 && (
              <>
                {" · "}
                <span className="figures font-semibold">{waiting}</span> waiting for review
              </>
            )}
          </p>
          <Link href={`/portal/${id}/branches`} className="mt-2 inline-block text-sm font-semibold text-brand-blue hover:text-navy">
            Manage branches →
          </Link>
        </Card>
        <Plan id={id} />
      </div>
    </div>
  );
}
