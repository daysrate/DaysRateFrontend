import Link from "next/link";
import { Check, Lock } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Label } from "@/components/ui/label";

export function Field({ id, label, hint, error, children }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-cool-grey">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputClass = "h-12 bg-white px-3 text-base";

export function FormError({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
      {children}
    </p>
  );
}

const AUTH_POINTS = [
  "Save the amounts you send and see the best payout each visit",
  "Get a notification when a payout reaches your target",
  "Comparing is free and doesn't need an account",
];

/**
 * Split layout for sign-in, registration and recovery: a navy panel with
 * the brand on the left (desktop only), the form on the right. These pages
 * hide the site header, so the shell carries its own way home.
 */
export function AuthShell({
  title,
  intro,
  aside,
  children,
}: {
  title: string;
  intro?: React.ReactNode;
  /** A short line beside the title, e.g. "New to Days Rate? Create an account". */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white lg:flex">
        <Link href="/" aria-label="Days Rate home">
          <Logo inverted />
        </Link>
        <div>
          <p className="text-3xl font-semibold leading-tight tracking-tight">
            See what actually arrives.
            <br />
            <span className="text-gold">Before you exchange.</span>
          </p>
          <ul className="mt-6 space-y-3 text-sm text-white/80">
            {AUTH_POINTS.map((p) => (
              <li key={p} className="flex gap-2.5">
                <Check className="mt-0.5 size-4 shrink-0 text-cyan" aria-hidden="true" />
                {p}
              </li>
            ))}
          </ul>
        </div>
        <p className="flex items-center gap-2 text-xs text-white/60">
          <Lock className="size-3.5" aria-hidden="true" />
          Days Rate Inc. is a comparison service. We never hold or move your money.
        </p>
      </aside>
      <div className="flex flex-col bg-white">
        <div className="flex items-center justify-between px-4 py-5 sm:px-8">
          <Link href="/" aria-label="Days Rate home" className="lg:invisible">
            <Logo className="h-7" />
          </Link>
          <Link href="/" className="text-sm font-medium text-cool-grey hover:text-brand-blue">
            ← Back to Days Rate
          </Link>
        </div>
        <div className="flex flex-1 items-start justify-center px-4 pb-16 pt-4 sm:items-center sm:px-8">
          <div className="w-full max-w-md">
            <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">{title}</h1>
            {aside && <p className="mt-1.5 text-sm text-cool-grey">{aside}</p>}
            {intro && <p className="mt-2 text-cool-grey">{intro}</p>}
            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
