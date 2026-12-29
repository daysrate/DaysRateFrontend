"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowUpDown, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { amountBucket, track } from "@/lib/analytics";
import type { Currency, CurrencyPair } from "@/lib/api/types";
import { formatDecimal } from "@/lib/format";
import { calculatorSchema, campaignFrom, isSupportedCorridor, toQueryString, type CalculatorValues, type CompareSearch } from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { TopOffers, useBestOffer } from "./best-offer-preview";
import { CurrencyCombobox } from "./currency-combobox";

type Props = { currencies: Currency[]; pairs: CurrencyPair[] | null; initial: CompareSearch };

const BOX = "flex h-14 overflow-hidden rounded-[10px] border border-input";

/**
 * The landing page's compact calculator: amount and currencies only, the
 * best payout live in the "Recipient gets" box, and the top three providers
 * under it. Country and delivery filters live on the Compare page.
 */
export function HomeCalculator({ currencies, pairs, initial }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    setError,
    watch,
    formState: { errors },
  } = useForm<CalculatorValues>({
    resolver: zodResolver(calculatorSchema),
    defaultValues: {
      amount: initial.amount,
      from: initial.from,
      to: initial.to,
      sendCountry: initial.sendCountry,
      receiveCountry: initial.receiveCountry,
      method: initial.method,
    },
  });
  const [amount, from, to] = watch(["amount", "from", "to"]);
  const offer = useBestOffer({ amount: amount ?? "", from: from ?? "", to: to ?? "", method: initial.method ?? "" });

  const swap = () => {
    const v = getValues();
    setValue("from", v.to, { shouldValidate: true });
    setValue("to", v.from, { shouldValidate: true });
    track("calculator_interacted", { field: "swap" });
  };

  const onSubmit = (values: CalculatorValues) => {
    if (pairs && !isSupportedCorridor(pairs, values.from, values.to)) {
      setError("to", { message: `We don't compare ${values.from} to ${values.to} yet.` });
      return;
    }
    track("comparison_submitted", { pair: `${values.from}/${values.to}`, amount_bucket: amountBucket(values.amount), delivery_method: values.method || null });
    const query = toQueryString({ ...values, sort: initial.sort, campaign: campaignFrom(window.location.search) });
    startTransition(() => router.push(`/compare?${query}`));
  };

  const count = offer.status === "ready" ? offer.offers.length : 0;
  const message =
    offer.status === "error"
      ? "Live rates aren't loading right now. You can still compare."
      : offer.status === "none"
        ? `No provider has a current rate for ${from} → ${to} at this amount.`
        : offer.status === "unsupported"
          ? `We don't compare ${from} → ${to} yet.`
          : null;
  const currencyError = errors.to?.message ?? errors.from?.message;

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Exchange rate calculator">
      <label htmlFor="amount" className="text-[13px] font-medium text-cool-grey">
        You send
      </label>
      <div className={cn(BOX, "mt-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/40", errors.amount && "border-destructive")}>
        <input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          className="figures min-w-0 flex-1 bg-white px-4 text-[22px] font-semibold text-ink outline-none"
          aria-invalid={!!errors.amount || undefined}
          aria-describedby={errors.amount ? "amount-error" : undefined}
          {...register("amount", { onChange: () => track("calculator_interacted", { field: "amount" }) })}
        />
        <Controller
          control={control}
          name="from"
          render={({ field }) => (
            <CurrencyCombobox
              id="from"
              variant="addon"
              label="Send currency"
              value={field.value}
              currencies={currencies}
              invalid={!!errors.from}
              onChange={(code) => {
                field.onChange(code);
                track("calculator_interacted", { field: "send_currency" });
              }}
            />
          )}
        />
      </div>
      {errors.amount && (
        <p id="amount-error" role="alert" className="mt-1 text-sm text-destructive">
          {errors.amount.message}
        </p>
      )}

      <div className="my-2.5 flex justify-center">
        <button
          type="button"
          onClick={swap}
          aria-label="Swap currencies"
          className="flex size-9 items-center justify-center rounded-full border border-input bg-white text-brand-blue hover:bg-pale-blue"
        >
          <ArrowUpDown className="size-4" aria-hidden="true" />
        </button>
      </div>

      <p id="gets-label" className="text-[13px] font-medium text-cool-grey">
        Recipient gets, best offer
      </p>
      <div className={cn(BOX, "mt-1.5 bg-[#f7fbff]", currencyError && "border-destructive")}>
        <div className="figures flex min-w-0 flex-1 items-center px-4 text-[22px] font-semibold text-brand-blue" aria-live="polite" aria-labelledby="gets-label">
          {offer.status === "ready" ? (
            <span className="truncate">{formatDecimal(offer.offers[0].net_payout, 2)}</span>
          ) : offer.status === "loading" ? (
            <span className="h-7 w-40 animate-pulse rounded bg-line" aria-label="Loading" />
          ) : (
            <span className="text-cool-grey">—</span>
          )}
        </div>
        <Controller
          control={control}
          name="to"
          render={({ field }) => (
            <CurrencyCombobox
              id="to"
              variant="addon"
              label="Receive currency"
              value={field.value}
              currencies={currencies}
              invalid={!!errors.to}
              describedBy={currencyError ? "to-error" : undefined}
              onChange={(code) => {
                field.onChange(code);
                track("calculator_interacted", { field: "receive_currency" });
              }}
            />
          )}
        />
      </div>
      {currencyError && (
        <p id="to-error" role="alert" className="mt-1 text-sm text-destructive">
          {currencyError}
        </p>
      )}

      <div className="mt-4">
        {offer.status === "ready" ? (
          <TopOffers offers={offer.offers} newest={offer.newest} to={to} />
        ) : message ? (
          <p className="rounded-lg bg-surface px-4 py-3 text-sm text-cool-grey">{message}</p>
        ) : null}
      </div>

      <Button type="submit" disabled={isPending} className="mt-4 h-12 w-full rounded-[10px] bg-gold text-[15px] font-bold text-navy hover:bg-gold-deep">
        {isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {isPending ? "Searching…" : count > 1 ? `Compare all ${count} providers` : "Compare rates"}
      </Button>
    </form>
  );
}
