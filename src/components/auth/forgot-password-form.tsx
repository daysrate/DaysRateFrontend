"use client";

import Link from "next/link";
import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fieldError, post } from "@/lib/auth/client";
import { Field, FormError, inputClass } from "./field";
import { OtpField } from "./otp-field";

export function ForgotPasswordForm() {
  const [step, setStep] = useState<"request" | "reset" | "done">("request");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | undefined>();

  async function request(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await post("/backend/request-password-reset", { email: email.trim().toLowerCase() });
    setPending(false);
    if (result.status === 429) {
      setError("Too many requests. Please try again later.");
      return;
    }
    // The same next step whether or not the address has an account.
    setStep("reset");
  }

  async function reset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPasswordError(undefined);
    if (!/^\d{6}$/.test(code.trim())) {
      setError("Enter the 6-digit code from the email.");
      return;
    }
    if (password.length < 8) {
      setPasswordError("Use at least 8 characters");
      return;
    }
    setPending(true);
    const result = await post("/backend/change_password", { email: email.trim().toLowerCase(), code: code.trim(), new_password: password });
    setPending(false);
    if (result.ok) {
      setStep("done");
      return;
    }
    const pw = fieldError(result.data, "new_password");
    if (pw) setPasswordError(pw);
    else setError(result.status === 429 ? "Too many attempts. Please try again later." : "That code is wrong or has expired. Request a new one.");
  }

  if (step === "done") {
    return (
      <div role="status" className="flex gap-3 rounded-xl border border-border bg-white p-6">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-brand-blue" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold text-navy">Password changed</h2>
          <p className="mt-1 text-sm text-cool-grey">
            You&apos;ve been signed out everywhere. <Link className="font-medium text-brand-blue underline" href="/sign-in">Sign in</Link> with your new password.
          </p>
        </div>
      </div>
    );
  }

  if (step === "request") {
    return (
      <form noValidate aria-label="Reset password" onSubmit={request} className="space-y-5">
        <p className="text-sm text-cool-grey">Enter your email and we&apos;ll send a 6-digit code to choose a new password.</p>
        <Field id="email" label="Email address">
          <Input id="email" type="email" autoComplete="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {error && <FormError>{error}</FormError>}
        <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Send reset code
        </Button>
        <p className="text-sm text-cool-grey">
          Remembered it?{" "}
          <Link href="/sign-in" className="font-medium text-brand-blue hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    );
  }

  return (
    <form noValidate aria-label="Choose a new password" onSubmit={reset} className="space-y-5">
      <p role="status" className="text-sm text-cool-grey">If that address has an account, we&apos;ve emailed a 6-digit code. It expires in 15 minutes.</p>
      <Field id="code" label="Reset code">
        <OtpField id="code" value={code} onChange={setCode} />
      </Field>
      <Field id="new_password" label="New password" hint="At least 8 characters." error={passwordError}>
        <Input id="new_password" type="password" autoComplete="new-password" className={inputClass} aria-invalid={!!passwordError} value={password} onChange={(e) => setPassword(e.target.value)} />
      </Field>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Save new password
      </Button>
      <p className="text-xs text-cool-grey">Changing your password also lifts any lock from failed sign-in attempts and signs you out everywhere.</p>
      <button type="button" onClick={() => { setStep("request"); setCode(""); }} className="text-sm text-brand-blue hover:underline">
        Use a different email
      </button>
    </form>
  );
}
