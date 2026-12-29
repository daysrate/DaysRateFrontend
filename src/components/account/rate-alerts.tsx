"use client";

import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellRing, Loader2, Plus } from "lucide-react";

import type { Quote } from "@/components/calculator/best-offer-preview";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatAge, formatDateTime, formatMoney, raiseByBps, subtractDecimal } from "@/lib/format";
import { me, PortalError } from "@/lib/portal/api";
import { cn } from "@/lib/utils";
import { CorridorFields, cleanAmount, type CorridorValues } from "./corridor-fields";
import type { CurrencyOption, RateAlert } from "./types";

const KEY = ["me", "alerts"];
/** The backend's MAX_ACTIVE_ALERTS: said up front, not only when a create is refused. */
export const ALERT_LIMIT = 20;
const QUICK_TARGETS = [50, 100, 200] as const; // basis points: +0.5%, +1%, +2%

type Errors = Partial<Record<keyof CorridorValues | "target_payout" | "form", string>>;

function Status({ alert }: { alert: RateAlert }) {
  if (alert.triggered_at) return <span className="rounded-full bg-[#e7f6ee] px-2 py-0.5 text-xs font-semibold text-gain">Reached</span>;
  if (alert.is_active) return <span className="rounded-full bg-pale-blue px-2 py-0.5 text-xs font-semibold text-brand-blue">Watching</span>;
  return <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-semibold text-cool-grey">Off</span>;
}

/** gap as a share of now, for display: "0.9%", or "0.05%" when small. */
export function gapPercent(gap: string, now: string): string | null {
  const g = Number(gap);
  const n = Number(now);
  if (!Number.isFinite(g) || !Number.isFinite(n) || n <= 0) return null;
  const pct = (g / n) * 100;
  return `${pct >= 0.1 ? pct.toFixed(1) : pct.toFixed(2)}%`;
}

/** How far the best current payout is from the target, exactly. */
function Gap({ alert }: { alert: RateAlert }) {
  const checked = alert.last_checked_at ? (
    <>
      {" · checked "}
      <time dateTime={alert.last_checked_at}>{formatAge(alert.last_checked_at)}</time>
    </>
  ) : null;
  if (!alert.best_offer) return <p className="text-xs text-cool-grey">No provider has a current rate for this transfer right now{checked}.</p>;
  const gap = subtractDecimal(alert.target_payout, alert.best_offer.net_payout);
  const short = gap !== null && !gap.startsWith("-") && /[1-9]/.test(gap);
  const pct = short && gap ? gapPercent(gap, alert.best_offer.net_payout) : null;
  return (
    <p className="text-xs text-cool-grey">
      Best now <span className="figures font-semibold text-ink">{formatMoney(alert.best_offer.net_payout, alert.receive_currency)}</span> with{" "}
      {alert.best_offer.provider_name}{" "}
      {gap !== null && (
        <span className={cn("figures", short ? "text-cool-grey" : "text-gain")}>
          · {short ? `${formatMoney(gap, alert.receive_currency)} to go${pct ? ` (${pct})` : ""}` : "at or above your target"}
        </span>
      )}
      {checked}
    </p>
  );
}

async function bestNow(values: CorridorValues): Promise<Quote> {
  const res = await fetch("/api/quote", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ amount: values.send_amount, from: values.send_currency, to: values.receive_currency, method: "" }),
  });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

/** The best payout right now for what's in the form, and one-tap targets above it. */
function TargetHelp({ values, onPick }: { values: CorridorValues; onPick: (target: string) => void }) {
  const amount = cleanAmount(values.send_amount);
  const [args, setArgs] = useState<CorridorValues | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setArgs(amount && values.send_currency !== values.receive_currency ? { ...values, send_amount: amount } : null), 400);
    return () => clearTimeout(t);
  }, [amount, values]);
  const quote = useQuery({ queryKey: ["quote", "alert", args], queryFn: () => bestNow(args!), enabled: !!args, staleTime: 30_000, retry: false });
  const best = quote.data?.offers[0];
  if (!args || quote.isError) return null;
  if (quote.isPending) return <p className="text-xs text-cool-grey sm:col-span-2 lg:col-span-5">Checking the best payout now…</p>;
  if (!best) return <p className="text-xs text-cool-grey sm:col-span-2 lg:col-span-5">No provider has a current rate for this transfer right now.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-cool-grey sm:col-span-2 lg:col-span-5">
      <span>
        Best now <span className="figures font-semibold text-ink">{formatMoney(best.net_payout, args.receive_currency)}</span> with {best.provider_name}.
        Set a target:
      </span>
      {QUICK_TARGETS.map((bps) => {
        const target = raiseByBps(best.net_payout, bps);
        return (
          target && (
            <button
              key={bps}
              type="button"
              onClick={() => onPick(target)}
              className="figures rounded-full border border-line bg-white px-2.5 py-1 font-semibold text-brand-blue hover:border-brand-blue"
              title={formatMoney(target, args.receive_currency)}
            >
              +{bps / 100}%
            </button>
          )
        );
      })}
    </div>
  );
}

function EditTarget({ alert, onDone }: { alert: RateAlert; onDone: () => void }) {
  const client = useQueryClient();
  const [target, setTarget] = useState(alert.target_payout);
  const [error, setError] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: (target_payout: string) => me<RateAlert>("PATCH", `alerts/${alert.id}`, { target_payout }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: KEY });
      onDone();
    },
    onError: (e) => setError(e instanceof PortalError ? (e.field("target_payout") ?? e.message) : "Something went wrong. Please try again."),
  });
  return (
    <form
      noValidate
      aria-label="Change target"
      className="flex flex-wrap items-end gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        const clean = cleanAmount(target);
        if (!clean) return setError("Enter the payout you're waiting for.");
        save.mutate(clean);
      }}
    >
      <div className="space-y-1">
        <Label htmlFor={`edit-${alert.id}`} className="text-xs">
          New target ({alert.receive_currency})
        </Label>
        <Input id={`edit-${alert.id}`} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} className="figures h-9 w-40 bg-white" />
      </div>
      <Button type="submit" size="sm" disabled={save.isPending}>
        Save
      </Button>
      <Button type="button" size="sm" variant="ghost" onClick={onDone}>
        Cancel
      </Button>
      {error && (
        <p role="alert" className="w-full text-xs text-destructive">
          {error}
        </p>
      )}
    </form>
  );
}

export function RateAlerts({
  currencies,
  defaults,
  draft,
}: {
  currencies: CurrencyOption[];
  defaults: CorridorValues;
  /** A transfer to start a new alert for, e.g. from a watchlist card's "Set alert". */
  draft?: CorridorValues | null;
}) {
  const client = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: () => me<RateAlert[]>("GET", "alerts") });
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [values, setValues] = useState<CorridorValues>(defaults);
  const [target, setTarget] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);
  const refresh = () => client.invalidateQueries({ queryKey: KEY });

  useEffect(() => {
    if (!draft) return;
    setValues(draft);
    setTarget("");
    setErrors({});
    setAdding(true);
    requestAnimationFrame(() => formRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" }));
  }, [draft]);

  const fail = (e: Error): Errors =>
    e instanceof PortalError
      ? {
          send_amount: e.field("send_amount"),
          receive_currency: e.field("receive_currency"),
          target_payout: e.field("target_payout"),
          form: e.field("non_field_errors") ?? (e.field("send_amount") || e.field("receive_currency") || e.field("target_payout") ? undefined : e.message),
        }
      : { form: "Something went wrong. Please try again." };

  const create = useMutation({
    mutationFn: (body: CorridorValues & { target_payout: string }) => me<RateAlert>("POST", "alerts", body),
    onSuccess: () => {
      setAdding(false);
      setTarget("");
      setErrors({});
      refresh();
    },
    onError: (e) => setErrors(fail(e)),
  });
  const update = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) => me<RateAlert>("PATCH", `alerts/${id}`, { is_active }),
    onSuccess: refresh,
  });
  const remove = useMutation({ mutationFn: (id: number) => me<null>("DELETE", `alerts/${id}`), onSuccess: refresh });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = cleanAmount(values.send_amount);
    const payout = cleanAmount(target);
    const next: Errors = {};
    if (!amount) next.send_amount = "Enter an amount above zero, with up to 2 decimals.";
    if (!payout) next.target_payout = "Enter the payout you're waiting for.";
    if (values.send_currency === values.receive_currency) next.receive_currency = "Pick two different currencies.";
    if (Object.keys(next).length) return setErrors(next);
    create.mutate({ ...values, send_amount: amount!, target_payout: payout! });
  };

  const actionError = update.error ?? remove.error;
  const active = list.data?.filter((a) => a.is_active).length ?? 0;
  const full = active >= ALERT_LIMIT;

  return (
    <section id="alerts" aria-labelledby="alerts-heading" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="alerts-heading" className="text-xl font-semibold text-navy">
            Rate alerts
          </h2>
          <p className="text-sm text-cool-grey">
            Tell us the payout you&apos;re waiting for. Each alert fires once, then switches itself off.
            {list.data && (
              <span className="figures">
                {" "}
                {active} of {ALERT_LIMIT} active.
              </span>
            )}
          </p>
        </div>
        {!adding && (
          <Button variant="outline" className="bg-white" onClick={() => setAdding(true)} disabled={full}>
            <Plus aria-hidden="true" />
            New alert
          </Button>
        )}
      </div>

      {full && (
        <p role="status" className="rounded-lg bg-pale-gold px-4 py-3 text-sm text-ink">
          You have {ALERT_LIMIT} active alerts, the most you can have at once. Turn one off or delete it to add another.
        </p>
      )}

      {adding && (
        <form
          ref={formRef}
          onSubmit={submit}
          noValidate
          aria-label="New rate alert"
          className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1.2fr_auto] lg:items-end"
        >
          <CorridorFields idPrefix="alert" values={values} currencies={currencies} errors={errors} onChange={setValues} />
          <div className="space-y-1.5">
            <Label htmlFor="alert-target">Alert me when they get at least</Label>
            <Input
              id="alert-target"
              inputMode="decimal"
              autoComplete="off"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              aria-invalid={!!errors.target_payout || undefined}
              className="figures h-10 bg-white"
              placeholder={values.receive_currency}
            />
            {errors.target_payout && <p className="text-xs text-destructive">{errors.target_payout}</p>}
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={create.isPending} className="h-10 bg-brand-blue font-semibold hover:bg-navy">
              {create.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              Create
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
          <TargetHelp values={values} onPick={setTarget} />
          {errors.form && (
            <p role="alert" className="text-sm text-destructive sm:col-span-2 lg:col-span-5">
              {errors.form}
            </p>
          )}
        </form>
      )}

      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError.message}
        </p>
      )}

      {list.isPending ? (
        <p className="text-sm text-cool-grey">Loading your alerts…</p>
      ) : list.isError ? (
        <p role="alert" className="rounded-xl border border-line bg-white p-5 text-sm text-destructive">
          {list.error.message}
        </p>
      ) : list.data.length === 0 ? (
        <div className="flex items-start gap-3 rounded-xl border border-line bg-white p-6 text-sm text-cool-grey">
          <BellRing className="mt-0.5 size-5 shrink-0 text-cool-grey" aria-hidden="true" />
          No alerts yet. Create one for a transfer you&apos;re waiting to make, with the payout that would make it worth it.
        </div>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line bg-white">
          {list.data.map((alert) => (
            <li key={alert.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="figures text-sm font-semibold text-navy">
                    {formatMoney(alert.send_amount, alert.send_currency)} → at least {formatMoney(alert.target_payout, alert.receive_currency)}
                  </p>
                  <Status alert={alert} />
                </div>
                {alert.triggered_at ? (
                  <p className="text-xs text-cool-grey">
                    Reached <time dateTime={alert.triggered_at}>{formatDateTime(alert.triggered_at)}</time>
                    {alert.triggered_payout && (
                      <>
                        {": "}
                        <span className="figures font-semibold text-ink">{formatMoney(alert.triggered_payout, alert.receive_currency)}</span>
                        {alert.triggered_provider && ` with ${alert.triggered_provider}`}
                      </>
                    )}
                    . Rates move, so check the live comparison before you send.
                  </p>
                ) : (
                  <Gap alert={alert} />
                )}
                {editing === alert.id && <EditTarget alert={alert} onDone={() => setEditing(null)} />}
              </div>
              <div className="flex shrink-0 gap-2">
                {editing !== alert.id && (
                  <Button variant="outline" size="sm" onClick={() => setEditing(alert.id)}>
                    Edit
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  disabled={update.isPending || (!alert.is_active && full)}
                  onClick={() => update.mutate({ id: alert.id, is_active: !alert.is_active })}
                >
                  {alert.is_active ? "Turn off" : alert.triggered_at ? "Watch again" : "Turn on"}
                </Button>
                <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" disabled={remove.isPending} onClick={() => remove.mutate(alert.id)}>
                  Delete
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
