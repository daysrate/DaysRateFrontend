"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** Called once all digits are in, e.g. to submit straight away. */
  onComplete?: (value: string) => void;
  length?: number;
  invalid?: boolean;
  describedBy?: string;
  autoFocus?: boolean;
};

/**
 * A one-time code shown as separate boxes. Underneath is a single real
 * input, so pasting, SMS/email autofill and screen readers all work as
 * they would on a plain field; the boxes only draw what it holds.
 */
export function OtpField({ id, value, onChange, onComplete, length = 6, invalid, describedBy, autoFocus }: Props) {
  const [focused, setFocused] = useState(false);
  const digits = value.slice(0, length).split("");
  const active = Math.min(digits.length, length - 1);

  return (
    <div className="relative w-fit">
      <div aria-hidden="true" className="flex gap-2">
        {Array.from({ length }, (_, i) => (
          <span
            key={i}
            className={cn(
              "figures flex h-14 w-11 items-center justify-center rounded-lg border bg-white text-2xl font-semibold text-navy transition-colors sm:w-12",
              invalid ? "border-destructive" : "border-line",
              focused && i === active && "border-brand-blue ring-3 ring-brand-blue/20",
            )}
          >
            {digits[i] ?? ""}
          </span>
        ))}
      </div>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        autoFocus={autoFocus}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        value={value}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, length);
          onChange(next);
          if (next.length === length && next !== value) onComplete?.(next);
        }}
        className="absolute inset-0 h-full w-full cursor-text bg-transparent text-transparent caret-transparent opacity-0 outline-none selection:bg-transparent"
      />
    </div>
  );
}
