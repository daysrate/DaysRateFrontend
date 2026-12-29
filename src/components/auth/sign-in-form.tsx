"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Lock, Mail } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { post } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { Field, FormError, inputClass } from "./field";
import { OtpField } from "./otp-field";

/** a•••@example.com: enough to recognise the address on a shared screen. */
export function maskEmail(email: string) {
  const [name, domain] = email.trim().split("@");
  return domain ? `${name.charAt(0)}•••@${domain}` : email;
}

type Step = "password" | "code" | "recovery";

export function SignInForm({ next = "/account" }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ kind: "locked" | "unverified"; detail: string } | null>(null);
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<Step>("password");
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string; otp?: string }>({});

  async function send(code?: string) {
    setPending(true);
    setError(null);
    setBlocked(null);
    const result = await post("/api/auth/login", { email: email.trim(), password, ...(code ? { otp: code } : {}) });
    setPending(false);
    if (result.ok) {
      router.push(result.data.mfa_enrolment_required ? "/account/security" : next);
      router.refresh();
      return;
    }
    const failure = result.data.code;
    if (failure === "mfa_required") {
      setStep("code");
      return;
    }
    if (failure === "mfa_invalid" && step === "password") setStep("code");
    const detail = String(result.data.detail ?? "We couldn't sign you in. Please try again.");
    if (failure === "account_locked") return setBlocked({ kind: "locked", detail });
    if (failure === "email_unverified") return setBlocked({ kind: "unverified", detail });
    setError(result.status === 0 ? "We couldn't reach Days Rate. Check your connection and try again." : detail);
  }

  async function onPassword(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof fieldErrors = {};
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = "Enter a valid email address";
    if (!password) errs.password = "Enter your password";
    setFieldErrors(errs);
    if (Object.keys(errs).length) return;
    await send();
  }

  async function onCode(e?: React.FormEvent, value = otp) {
    e?.preventDefault();
    const code = value.trim();
    const ok = step === "code" ? /^\d{6}$/.test(code) : code.length >= 6;
    if (!ok) {
      setFieldErrors({ otp: step === "code" ? "Enter the code from your authenticator app" : "Enter one of your recovery codes" });
      return;
    }
    setFieldErrors({});
    await send(code);
  }

  if (blocked?.kind === "locked") {
    return (
      <div role="alert" className="space-y-4 rounded-xl border border-line bg-surface p-5">
        <span className="flex size-10 items-center justify-center rounded-full bg-white text-navy ring-1 ring-line">
          <Lock className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-navy">Too many attempts</h2>
          <p className="mt-1 text-sm text-ink">{blocked.detail}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/forgot-password" className={buttonVariants()}>
            Reset password
          </Link>
          <Link href="/" className={buttonVariants({ variant: "outline" })}>
            Back to Days Rate
          </Link>
        </div>
      </div>
    );
  }

  if (blocked?.kind === "unverified") {
    return (
      <div role="alert" className="space-y-4 rounded-xl border border-line bg-surface p-5">
        <span className="flex size-10 items-center justify-center rounded-full bg-white text-navy ring-1 ring-line">
          <Mail className="size-5" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-navy">Confirm your email first</h2>
          <p className="mt-1 text-sm text-ink">
            {blocked.detail} We sent a 6-digit code to <strong>{maskEmail(email)}</strong>. Enter it to finish, then sign in.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/verify-email?email=${encodeURIComponent(email.trim())}`} className={buttonVariants()}>
            Enter your confirmation code
          </Link>
          <Link href="/register" className={buttonVariants({ variant: "outline" })}>
            Use a different email
          </Link>
        </div>
      </div>
    );
  }

  if (step !== "password") {
    const recovery = step === "recovery";
    return (
      <form noValidate aria-label="Two-step sign-in" onSubmit={onCode} className="space-y-5">
        <div>
          <h2 className="text-lg font-semibold text-navy">{recovery ? "Use a recovery code" : "Enter your 6-digit code"}</h2>
          <p className="mt-1 text-sm text-cool-grey">
            {recovery
              ? "Enter one of the recovery codes you saved when you set up two-step sign-in. Each works once."
              : "Open your authenticator app and enter the code for Days Rate."}
          </p>
        </div>
        {recovery ? (
          <Field id="otp" label="Recovery code" error={fieldErrors.otp}>
            <Input id="otp" autoComplete="one-time-code" autoFocus className={cn(inputClass, "figures")} aria-invalid={!!fieldErrors.otp} value={otp} onChange={(e) => setOtp(e.target.value)} />
          </Field>
        ) : (
          <Field id="otp" label="Authenticator code" error={fieldErrors.otp}>
            <OtpField id="otp" autoFocus value={otp} invalid={!!fieldErrors.otp || !!error} onChange={setOtp} onComplete={(v) => onCode(undefined, v)} />
          </Field>
        )}
        {error && <FormError>{error}</FormError>}
        <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
          Verify
        </Button>
        <div className="space-y-1 text-sm">
          <button
            type="button"
            className="font-medium text-brand-blue hover:underline"
            onClick={() => {
              setStep(recovery ? "code" : "recovery");
              setOtp("");
              setError(null);
              setFieldErrors({});
            }}
          >
            {recovery ? "Use your authenticator app instead" : "Use a recovery code instead"}
          </button>
          {recovery && (
            <p className="text-cool-grey">
              No codes either?{" "}
              <Link href="/contact" className="text-brand-blue hover:underline">
                Contact support
              </Link>
              . We&apos;ll check it&apos;s you before resetting two-step sign-in.
            </p>
          )}
        </div>
      </form>
    );
  }

  return (
    <form noValidate aria-label="Sign in" onSubmit={onPassword} className="space-y-5">
      <Field id="email" label="Email address" error={fieldErrors.email}>
        <Input id="email" type="email" autoComplete="email" className={inputClass} aria-invalid={!!fieldErrors.email} value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <label htmlFor="password" className="text-sm font-medium text-ink">
            Password
          </label>
          <Link href="/forgot-password" className="text-sm text-brand-blue hover:underline">
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <Input
            id="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            className={cn(inputClass, "pr-16")}
            aria-invalid={!!fieldErrors.password}
            aria-describedby={fieldErrors.password ? "password-error" : undefined}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-sm font-medium text-brand-blue hover:bg-pale-blue"
            aria-pressed={show}
            aria-label={show ? "Hide password" : "Show password"}
            onClick={() => setShow((v) => !v)}
          >
            {show ? "Hide" : "Show"}
          </button>
        </div>
        {fieldErrors.password && (
          <p id="password-error" role="alert" className="text-sm text-destructive">
            {fieldErrors.password}
          </p>
        )}
      </div>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Sign in
      </Button>
      <p className="rounded-lg bg-surface px-3 py-2.5 text-xs leading-relaxed text-cool-grey">
        Signing in for an institution? Use the same page: you&apos;ll see your institution after signing in.
      </p>
    </form>
  );
}
