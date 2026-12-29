"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldError, post } from "@/lib/auth/client";
import { Field, FormError, inputClass } from "./field";

/** Dialling codes offered beside the phone field; typing a number that starts with + overrides it. */
const DIAL_CODES: [string, string][] = [
  ["+234", "Nigeria +234"],
  ["+233", "Ghana +233"],
  ["+254", "Kenya +254"],
  ["+27", "South Africa +27"],
  ["+44", "United Kingdom +44"],
  ["+1", "United States / Canada +1"],
  ["+353", "Ireland +353"],
  ["+49", "Germany +49"],
  ["+971", "United Arab Emirates +971"],
];

/** The full international number from the prefix and what was typed. */
export function fullPhone(prefix: string, typed: string): string {
  const digits = typed.replace(/[\s()-]/g, "");
  if (digits.startsWith("+")) return digits;
  return `${prefix}${digits.replace(/^0+/, "")}`;
}

type Errors = Partial<Record<"first_name" | "last_name" | "email" | "phone_number" | "password" | "confirm", string>>;

export function RegisterForm() {
  const router = useRouter();
  const [v, setV] = useState({ first_name: "", last_name: "", email: "", phone_number: "", password: "", confirm: "" });
  const [prefix, setPrefix] = useState("+234");
  const phone = fullPhone(prefix, v.phone_number);
  // Said as soon as what is typed stops matching, not only on submit.
  const mismatch = v.confirm.length > 0 && !v.password.startsWith(v.confirm);
  const [errors, setErrors] = useState<Errors>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Errors = {};
    if (!v.first_name.trim()) errs.first_name = "Enter your first name";
    if (!v.last_name.trim()) errs.last_name = "Enter your last name";
    if (!/^\S+@\S+\.\S+$/.test(v.email.trim())) errs.email = "Enter a valid email address";
    if (!/^\+[1-9]\d{6,14}$/.test(phone)) errs.phone_number = "Enter a valid phone number. Choose the country code, or type it with +";
    if (v.password.length < 8) errs.password = "Use at least 8 characters";
    if (v.confirm !== v.password) errs.confirm = "The passwords don't match";
    setErrors(errs);
    setGeneral(null);
    if (Object.keys(errs).length) return;

    setPending(true);
    const form = new FormData();
    form.set("first_name", v.first_name.trim());
    form.set("last_name", v.last_name.trim());
    form.set("email", v.email.trim().toLowerCase());
    form.set("phone_number", phone);
    form.set("password", v.password);
    const result = await post("/backend/customers", form);
    setPending(false);

    if (result.ok) {
      router.push(`/verify-email?email=${encodeURIComponent(v.email.trim().toLowerCase())}`);
      return;
    }
    const mapped: Errors = {};
    for (const key of ["first_name", "last_name", "email", "phone_number", "password"] as const) {
      const msg = fieldError(result.data, key);
      if (msg) mapped[key] = msg;
    }
    setErrors(mapped);
    if (Object.keys(mapped).length === 0) {
      setGeneral(result.status === 429 ? "Too many sign-up attempts. Please try again later." : "We couldn't create your account. Please try again.");
    }
  }

  return (
    <form noValidate aria-label="Create account" onSubmit={onSubmit} className="space-y-5 rounded-xl border border-border bg-white p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="first_name" label="First name" error={errors.first_name}>
          <Input id="first_name" autoComplete="given-name" className={inputClass} aria-invalid={!!errors.first_name} value={v.first_name} onChange={set("first_name")} />
        </Field>
        <Field id="last_name" label="Last name" error={errors.last_name}>
          <Input id="last_name" autoComplete="family-name" className={inputClass} aria-invalid={!!errors.last_name} value={v.last_name} onChange={set("last_name")} />
        </Field>
      </div>
      <Field id="email" label="Email address" hint="We'll send a 6-digit code to confirm it." error={errors.email}>
        <Input id="email" type="email" autoComplete="email" className={inputClass} aria-invalid={!!errors.email} value={v.email} onChange={set("email")} />
      </Field>
      <Field id="phone_number" label="Phone number" hint="Pick your country code, or type the full number with +." error={errors.phone_number}>
        <div className="flex gap-2">
          <select
            aria-label="Country code"
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            disabled={v.phone_number.trim().startsWith("+")}
            className="h-12 w-28 shrink-0 rounded-md border border-input bg-white px-2 text-base disabled:opacity-50"
          >
            {DIAL_CODES.map(([code, label]) => (
              <option key={code} value={code} label={code}>
                {label}
              </option>
            ))}
          </select>
          <Input id="phone_number" type="tel" autoComplete="tel-national" className={inputClass} aria-invalid={!!errors.phone_number} value={v.phone_number} onChange={set("phone_number")} />
        </div>
      </Field>
      <Field id="password" label="Password" hint="At least 8 characters. Avoid common or all-number passwords." error={errors.password}>
        <Input id="password" type="password" autoComplete="new-password" className={inputClass} aria-invalid={!!errors.password} value={v.password} onChange={set("password")} />
      </Field>
      <Field id="confirm" label="Confirm password" error={errors.confirm ?? (mismatch ? "The passwords don't match" : undefined)}>
        <Input id="confirm" type="password" autoComplete="new-password" className={inputClass} aria-invalid={!!errors.confirm} value={v.confirm} onChange={set("confirm")} />
      </Field>
      {general && <FormError>{general}</FormError>}
      <p className="text-xs text-cool-grey">
        By creating an account you agree to our{" "}
        <Link className="underline" href="/terms">Terms</Link> and <Link className="underline" href="/privacy-policy">Privacy Policy</Link>.
      </p>
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Create account
      </Button>
    </form>
  );
}
