"use client";

import Link from "next/link";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BellPlus, Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatAge, formatMoney } from "@/lib/format";
import { me, PortalError } from "@/lib/portal/api";
import { CorridorFields, cleanAmount, type CorridorValues } from "./corridor-fields";
import type { CurrencyOption, WatchItem } from "./types";

const KEY = ["me", "watchlist"];
/** The backend's MAX_WATCHLIST_ITEMS. */
export const WATCH_LIMIT = 20;

function compareHref(item: Pick<WatchItem, "send_amount" | "send_currency" | "receive_currency">) {
  const q = new URLSearchParams({ amount: item.send_amount, from: item.send_currency, to: item.receive_currency });
  return `/compare?${q}`;
}

export function Watchlist({
  currencies,
  defaults,
  onSetAlert,
}: {
  currencies: CurrencyOption[];
  defaults: CorridorValues;
  /** Start a rate alert for this transfer. */
  onSetAlert?: (values: CorridorValues) => void;
}) {
  const client = useQueryClient();
  const list = useQuery({ queryKey: KEY, queryFn: () => me<WatchItem[]>("GET", "watchlist") });
  const [adding, setAdding] = useState(false);
  const [values, setValues] = useState<CorridorValues>(defaults);
  const [errors, setErrors] = useState<Partial<Record<keyof CorridorValues | "form", string>>>({});

  const add = useMutation({
    mutationFn: (body: CorridorValues) => me<WatchItem>("POST", "watchlist", body),
    onSuccess: () => {
      setAdding(false);
      setErrors({});
      client.invalidateQueries({ queryKey: KEY });
    },
    onError: (e) =>
      setErrors(
        e instanceof PortalError
          ? {
              send_amount: e.field("send_amount"),
              send_currency: e.field("send_currency"),
              receive_currency: e.field("receive_currency"),
              form: e.field("non_field_errors") ?? (e.field("send_amount") || e.field("receive_currency") ? undefined : e.message),
            }
          : { form: "Something went wrong. Please try again." },
      ),
  });
  const remove = useMutation({
    mutationFn: (id: number) => me<null>("DELETE", `watchlist/${id}`),
    onSuccess: () => client.invalidateQueries({ queryKey: KEY }),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = cleanAmount(values.send_amount);
    if (!amount) return setErrors({ send_amount: "Enter an amount above zero, with up to 2 decimals." });
    if (values.send_currency === values.receive_currency) return setErrors({ receive_currency: "Pick two different currencies." });
    add.mutate({ ...values, send_amount: amount });
  };

  return (
    <section id="watchlist" aria-labelledby="watchlist-heading" className="scroll-mt-24 space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="watchlist-heading" className="text-xl font-semibold text-navy">
            Watchlist
          </h2>
          <p className="text-sm text-cool-grey">
            The best current payout for transfers you make often, worked out live.
            {list.data && (
              <span className="figures">
                {" "}
                {list.data.length} of {WATCH_LIMIT}.
              </span>
            )}
          </p>
        </div>
        {!adding && (
          <Button variant="outline" className="bg-white" onClick={() => setAdding(true)} disabled={(list.data?.length ?? 0) >= WATCH_LIMIT}>
            <Plus aria-hidden="true" />
            Watch a transfer
          </Button>
        )}
      </div>

      {(list.data?.length ?? 0) >= WATCH_LIMIT && (
        <p role="status" className="rounded-lg bg-pale-gold px-4 py-3 text-sm text-ink">
          You&apos;re watching {WATCH_LIMIT} transfers, the most at once. Remove one to add another.
        </p>
      )}

      {adding && (
        <form onSubmit={submit} noValidate aria-label="Watch a transfer" className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
          <CorridorFields idPrefix="watch" values={values} currencies={currencies} errors={errors} onChange={setValues} />
          <div className="flex gap-2">
            <Button type="submit" disabled={add.isPending} className="h-10 bg-brand-blue font-semibold hover:bg-navy">
              {add.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
              Add
            </Button>
            <Button type="button" variant="ghost" className="h-10" onClick={() => setAdding(false)}>
              Cancel
            </Button>
          </div>
          {errors.form && (
            <p role="alert" className="text-sm text-destructive sm:col-span-4">
              {errors.form}
            </p>
          )}
        </form>
      )}

      {list.isPending ? (
        <p className="text-sm text-cool-grey">Loading your watchlist…</p>
      ) : list.isError ? (
        <p role="alert" className="rounded-xl border border-line bg-white p-5 text-sm text-destructive">
          {list.error.message}
        </p>
      ) : list.data.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-white p-6 text-sm text-cool-grey">
          <p className="font-medium text-navy">Nothing watched yet</p>
          <p className="mt-1">Add a transfer you make often, and its best current payout shows here each time you visit.</p>
          {!adding && (
            <button
              type="button"
              className="mt-3 font-semibold text-brand-blue hover:text-navy"
              onClick={() => {
                setValues(defaults);
                setAdding(true);
              }}
            >
              Start with {formatMoney(defaults.send_amount, defaults.send_currency)} → {defaults.receive_currency}
            </button>
          )}
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {list.data.map((item) => (
            <li key={item.id} className="flex flex-col rounded-xl border border-line bg-white p-4">
              <div className="flex items-start justify-between gap-2">
                <p className="figures text-sm font-semibold text-navy">
                  {formatMoney(item.send_amount, item.send_currency)} → {item.receive_currency}
                </p>
                <button
                  type="button"
                  onClick={() => remove.mutate(item.id)}
                  disabled={remove.isPending}
                  className="rounded p-1 text-cool-grey hover:bg-surface hover:text-destructive"
                  aria-label={`Stop watching ${item.send_currency} to ${item.receive_currency}`}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </div>
              {item.best_offer ? (
                <>
                  <p className="mt-3 text-xs text-cool-grey">Best payout now</p>
                  <p className="figures whitespace-nowrap text-xl font-semibold text-navy">{formatMoney(item.best_offer.net_payout, item.receive_currency)}</p>
                  <p className="text-xs text-cool-grey">
                    {item.best_offer.provider_name} · updated <time dateTime={item.best_offer.last_updated}>{formatAge(item.best_offer.last_updated)}</time>
                    {" · "}
                    {item.best_offer.offers_count} {item.best_offer.offers_count === 1 ? "offer" : "offers"}
                  </p>
                </>
              ) : (
                <p className="mt-3 text-sm text-cool-grey">No provider has a current rate for this transfer right now.</p>
              )}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <Link href={compareHref(item)} className="text-sm font-semibold text-brand-blue hover:text-navy">
                  <span className="whitespace-nowrap">Compare all →</span>
                </Link>
                {onSetAlert && (
                  <button
                    type="button"
                    onClick={() => onSetAlert({ send_amount: item.send_amount, send_currency: item.send_currency, receive_currency: item.receive_currency })}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-sm font-medium text-navy hover:bg-surface"
                  >
                    <BellPlus className="size-4" aria-hidden="true" />
                    Set alert
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
