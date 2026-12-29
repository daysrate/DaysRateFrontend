"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeftRight, Loader2, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { amountBucket, track } from "@/lib/analytics";
import { DELIVERY_METHODS, type Country, type Currency, type CurrencyPair } from "@/lib/api/types";
import { DELIVERY_METHOD_LABELS } from "@/lib/labels";
import {
  calculatorSchema,
  campaignFrom,
  isSupportedCorridor,
  toQueryString,
  type CalculatorValues,
  type CompareSearch,
} from "@/lib/search-params";
import { cn } from "@/lib/utils";
import { CurrencyCombobox } from "./currency-combobox";
import { NativeSelect } from "./native-select";

type Props = {
  currencies: Currency[];
  pairs: CurrencyPair[] | null;
  countries: Country[];
  initial: CompareSearch;
  layout?: "hero" | "bar";
  submitLabel?: string;
};

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

export function FxCalculator({ currencies, pairs, countries, initial, layout = "hero", submitLabel = "Compare rates" }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const {
    control,
    register,
    handleSubmit,
    setValue,
    getValues,
    setError,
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


  const swap = () => {
    const { from, to } = getValues();
    setValue("from", to, { shouldValidate: true });
    setValue("to", from, { shouldValidate: true });
    track("calculator_interacted", { field: "swap" });
  };

  const onSubmit = (values: CalculatorValues) => {
    // Only possible to check when the pair list loaded; otherwise the
    // backend's pair_supported flag covers it on the results page.
    if (pairs && !isSupportedCorridor(pairs, values.from, values.to)) {
      setError("to", { message: `We don't compare ${values.from} to ${values.to} yet.` });
      return;
    }
    track("comparison_submitted", {
      pair: `${values.from}/${values.to}`,
      amount_bucket: amountBucket(values.amount),
      delivery_method: values.method || null,
    });
    // Read at submit time (not via useSearchParams) so static pages keep
    // rendering the calculator on the server.
    const campaign = campaignFrom(window.location.search);
    const query = toQueryString({ ...values, sort: initial.sort, campaign });
    startTransition(() => router.push(`/compare?${query}`));
  };

  const hero = layout === "hero";

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      aria-label="Exchange rate calculator"
      className={cn("grid gap-4", hero ? "sm:grid-cols-2" : "sm:grid-cols-2 xl:grid-cols-6 xl:items-end")}
    >
      <div className={cn("space-y-1.5", hero ? "sm:col-span-2" : "sm:col-span-2 xl:col-span-1")}>
        <Label htmlFor="amount">You send</Label>
        <Input
          id="amount"
          inputMode="decimal"
          autoComplete="off"
          className="h-12 text-lg font-semibold figures"
          aria-invalid={!!errors.amount || undefined}
          aria-describedby={errors.amount ? "amount-error" : undefined}
          {...register("amount", { onChange: () => track("calculator_interacted", { field: "amount" }) })}
        />
        <FieldError id="amount-error" message={errors.amount?.message} />
      </div>

      <div className={cn("grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2", hero ? "sm:col-span-2" : "sm:col-span-2 xl:col-span-2")}>
        <div className="space-y-1.5">
          <Label htmlFor="from">From</Label>
          <Controller
            control={control}
            name="from"
            render={({ field }) => (
              <CurrencyCombobox
                id="from"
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
        <Button type="button" variant="outline" size="icon-lg" className="mb-1.5 size-9" onClick={swap} aria-label="Swap currencies">
          <ArrowLeftRight />
        </Button>
        <div className="space-y-1.5">
          <Label htmlFor="to">To</Label>
          <Controller
            control={control}
            name="to"
            render={({ field }) => (
              <CurrencyCombobox
                id="to"
                label="Receive currency"
                value={field.value}
                currencies={currencies}
                invalid={!!errors.to}
                describedBy={errors.to ? "to-error" : undefined}
                onChange={(code) => {
                  field.onChange(code);
                  track("calculator_interacted", { field: "receive_currency" });
                }}
              />
            )}
          />
        </div>
        <div className="col-span-3">
          <FieldError id="to-error" message={errors.to?.message ?? errors.from?.message} />
        </div>
      </div>

      <div className={cn("space-y-1.5", !hero && "xl:col-span-1")}>
        <Label htmlFor="sendCountry">Sending from</Label>
        <NativeSelect id="sendCountry" {...register("sendCountry")}>
          <option value="">Any country</option>
          {countries.map((c) => (
            <option key={c.iso_code} value={c.iso_code}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className={cn("space-y-1.5", !hero && "xl:col-span-1")}>
        <Label htmlFor="receiveCountry">Receiving in</Label>
        <NativeSelect id="receiveCountry" {...register("receiveCountry")}>
          <option value="">Any country</option>
          {countries.map((c) => (
            <option key={c.iso_code} value={c.iso_code}>
              {c.name}
            </option>
          ))}
        </NativeSelect>
      </div>

      <div className={cn("space-y-1.5", hero ? "sm:col-span-2" : "sm:col-span-2 xl:col-span-1")}>
        <Label htmlFor="method">Delivery method</Label>
        <NativeSelect
          id="method"
          {...register("method", { onChange: () => track("calculator_interacted", { field: "delivery_method" }) })}
        >
          <option value="">Any method</option>
          {DELIVERY_METHODS.map((m) => (
            <option key={m} value={m}>
              {DELIVERY_METHOD_LABELS[m]}
            </option>
          ))}
        </NativeSelect>
      </div>

      <Button
        type="submit"
        disabled={isPending}
        className={cn("h-12 bg-gold text-base font-semibold text-navy hover:bg-gold-deep", hero ? "sm:col-span-2" : "sm:col-span-2 xl:col-span-6")}
      >
        {isPending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
        {isPending ? "Searching…" : submitLabel}
      </Button>
    </form>
  );
}
