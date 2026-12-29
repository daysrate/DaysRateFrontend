"use client";

import { NativeSelect } from "@/components/calculator/native-select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CurrencyOption } from "./types";

export type CorridorValues = { send_currency: string; receive_currency: string; send_amount: string };

/** Amount, send currency and receive currency: shared by the watchlist and alert forms. */
export function CorridorFields({
  idPrefix,
  values,
  currencies,
  errors,
  onChange,
}: {
  idPrefix: string;
  values: CorridorValues;
  currencies: CurrencyOption[];
  errors: Partial<Record<keyof CorridorValues, string>>;
  onChange: (next: CorridorValues) => void;
}) {
  const set = (key: keyof CorridorValues) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onChange({ ...values, [key]: e.target.value });
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-amount`}>You send</Label>
        <Input
          id={`${idPrefix}-amount`}
          inputMode="decimal"
          autoComplete="off"
          value={values.send_amount}
          onChange={set("send_amount")}
          aria-invalid={!!errors.send_amount || undefined}
          className="figures h-10 bg-white"
        />
        {errors.send_amount && <p className="text-xs text-destructive">{errors.send_amount}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-from`}>From</Label>
        <NativeSelect id={`${idPrefix}-from`} value={values.send_currency} onChange={set("send_currency")} className="h-10 bg-white">
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} · {c.name}
            </option>
          ))}
        </NativeSelect>
        {errors.send_currency && <p className="text-xs text-destructive">{errors.send_currency}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-to`}>To</Label>
        <NativeSelect id={`${idPrefix}-to`} value={values.receive_currency} onChange={set("receive_currency")} className="h-10 bg-white">
          {currencies.map((c) => (
            <option key={c.code} value={c.code}>
              {c.code} · {c.name}
            </option>
          ))}
        </NativeSelect>
        {errors.receive_currency && <p className="text-xs text-destructive">{errors.receive_currency}</p>}
      </div>
    </>
  );
}

/** "1,000" or "1000.5" → "1000.5"; null when it isn't a positive amount with at most 2 decimals. */
export function cleanAmount(raw: string): string | null {
  const v = raw.replace(/,/g, "").trim();
  if (!/^\d{1,13}(\.\d{1,2})?$/.test(v) || Number(v) <= 0) return null;
  return v;
}
