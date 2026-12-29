"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { post } from "@/lib/auth/client";
import { Field, FormError, inputClass } from "./field";
import { OtpField } from "./otp-field";

/** Seconds before "send a new code" is offered again after a send. */
export const RESEND_WAIT = 60;

export function VerifyEmailForm({ email: initialEmail = "" }: { email?: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [editing, setEditing] = useState(!/^\S+@\S+\.\S+$/.test(initialEmail));
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function submit(value = code) {
    setNotice(null);
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !/^\d{6}$/.test(value.trim())) {
      setError("Enter your email address and the 6-digit code we sent you.");
      return;
    }
    setPending(true);
    setError(null);
    const result = await post("/backend/verify-registration", { email: email.trim().toLowerCase(), registration_token: value.trim() });
    setPending(false);
    if (result.ok) setDone(true);
    else setError(result.status === 429 ? "Too many attempts. Please try again later." : "That code didn't match. Check it and try again.");
  }

  async function resend() {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter your email address first.");
      return;
    }
    setError(null);
    await post("/backend/resend-verify-registration", { email: email.trim().toLowerCase() });
    // Same message whether or not the address has an account.
    setNotice("If that address has an account, we've sent a new code.");
    setWait(RESEND_WAIT);
  }

  if (done) {
    return (
      <div role="status" className="flex gap-3 rounded-xl border border-line bg-surface p-6">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-brand-blue" aria-hidden="true" />
        <div>
          <h2 className="text-lg font-semibold text-navy">Email confirmed</h2>
          <p className="mt-1 text-sm text-cool-grey">
            You can now{" "}
            <Link className="font-medium text-brand-blue underline" href="/sign-in">
              sign in
            </Link>
            .
          </p>
        </div>
      </div>
    );
  }

  const mm = Math.floor(wait / 60);
  const ss = String(wait % 60).padStart(2, "0");

  return (
    <form
      noValidate
      aria-label="Confirm email"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="space-y-5"
    >
      {editing ? (
        <Field id="email" label="Email address">
          <Input id="email" type="email" autoComplete="email" className={inputClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
      ) : (
        <p className="text-sm text-ink">
          We sent a 6-digit code to <strong>{email}</strong>.{" "}
          <button type="button" className="font-medium text-brand-blue hover:underline" onClick={() => setEditing(true)}>
            Wrong address?
          </button>
        </p>
      )}
      <Field id="code" label="Confirmation code">
        <OtpField id="code" autoFocus={!editing} value={code} invalid={!!error} onChange={setCode} onComplete={(v) => submit(v)} />
      </Field>
      {error && <FormError>{error}</FormError>}
      {notice && (
        <p role="status" className="text-sm text-cool-grey">
          {notice}
        </p>
      )}
      <Button type="submit" size="lg" className="h-12 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Confirm email
      </Button>
      <p className="text-sm text-cool-grey">
        Didn&apos;t get it? Check spam, or{" "}
        {wait > 0 ? (
          <span>
            send a new code <span className="figures">(in {mm}:{ss})</span>
          </span>
        ) : (
          <button type="button" onClick={resend} className="font-medium text-brand-blue hover:underline">
            send a new code
          </button>
        )}
        .
      </p>
    </form>
  );
}
