"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { post } from "@/lib/auth/client";
import { Field, FormError, inputClass } from "./field";
import { OtpField } from "./otp-field";

type Status = { enrolled: boolean; required: boolean; recovery_codes_remaining: number };

async function getStatus(): Promise<Status | null> {
  try {
    const r = await fetch("/api/mfa/status", { headers: { Accept: "application/json" } });
    return r.ok ? ((await r.json()) as Status) : null;
  } catch {
    return null;
  }
}

function Box({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4 rounded-xl border border-border bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold text-navy">{title}</h2>
      {children}
    </section>
  );
}

function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const text = `Days Rate recovery codes. Each works once.\n\n${codes.join("\n")}\n`;
  return (
    <Box title="Save your recovery codes">
      <p className="text-sm text-ink">If you lose your phone, each code signs you in once. We won&apos;t show them again.</p>
      <ul aria-label="Recovery codes" className="grid grid-cols-2 gap-2 rounded-lg bg-muted p-3 font-mono text-sm">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
            const a = document.createElement("a");
            a.href = url;
            a.download = "days-rate-recovery-codes.txt";
            a.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            } catch {
              setCopied(false);
            }
          }}
        >
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <label className="flex items-center gap-2.5 text-sm text-ink">
        <input type="checkbox" className="size-4 accent-brand-blue" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
        I&apos;ve saved these somewhere safe
      </label>
      <Button size="lg" onClick={onDone} disabled={!saved}>
        Done
      </Button>
    </Box>
  );
}

/** Set up, review and (for non-privileged accounts) turn off two-step verification. */
export function SecurityPanel({ setupRequired = false }: { setupRequired?: boolean }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null | undefined>(undefined);
  const [secret, setSecret] = useState<{ secret: string; uri: string } | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const load = useCallback(async () => setStatus(await getStatus()), []);
  useEffect(() => {
    void load();
  }, [load]);

  async function run(action: string, body: Record<string, string> = {}) {
    setPending(true);
    setError(null);
    const r = await post(`/api/mfa/${action}`, body);
    setPending(false);
    if (r.status === 401 && r.data.code === "session_expired") {
      window.location.assign("/sign-in?next=/account/security");
    }
    return r;
  }

  async function start() {
    const r = await run("setup");
    if (r.ok) setSecret({ secret: String(r.data.secret), uri: String(r.data.otpauth_uri) });
    else setError(String(r.data.detail ?? "Couldn't start setup. Please try again."));
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.replace(/\s/g, ""))) return setError("Enter the 6-digit code from your app.");
    const r = await run("confirm", { code });
    if (r.ok) {
      setSecret(null);
      setCode("");
      setCodes((r.data.recovery_codes as string[]) ?? []);
      await load();
    } else setError(String(r.data.detail ?? "That code isn't right. Check the app and try again."));
  }

  async function regenerate(e: React.FormEvent) {
    e.preventDefault();
    const r = await run("recovery-codes", { code });
    if (r.ok) {
      setCode("");
      setCodes((r.data.recovery_codes as string[]) ?? []);
      await load();
    } else setError(String(r.data.detail ?? "That code isn't right."));
  }

  async function turnOff(e: React.FormEvent) {
    e.preventDefault();
    const r = await run("disable", { code });
    if (r.ok) {
      setCode("");
      await load();
    } else setError(String(r.data.detail ?? "Couldn't turn it off."));
  }

  if (status === undefined) return <p className="text-sm text-cool-grey">Loading…</p>;
  if (status === null) return <FormError>We couldn&apos;t load your security settings. Refresh the page to try again.</FormError>;

  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        onDone={() => {
          setCodes(null);
          if (setupRequired) router.push("/account");
          router.refresh();
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {setupRequired && !status.enrolled && (
        <p role="status" className="rounded-lg bg-pale-gold px-3 py-2 text-sm text-ink">
          Your account has staff access, so it needs two-step verification before you can continue.
        </p>
      )}
      {error && <FormError>{error}</FormError>}

      {!status.enrolled && !secret && (
        <Box title="Two-step verification is off">
          <p className="text-sm text-ink">
            Add a code from an authenticator app (such as Google Authenticator, Microsoft Authenticator or 1Password) to protect your account even if your password is stolen.
          </p>
          <Button size="lg" onClick={start} disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Set up two-step verification
          </Button>
        </Box>
      )}

      {!status.enrolled && secret && (
        <Box title="Set up two-step sign-in">
          <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
            <li>
              In your authenticator app choose <strong>Add account</strong>, then <strong>Enter a setup key</strong>.
            </li>
            <li>
              Type this key: <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-base tracking-wider" data-testid="setup-key">{secret.secret}</code>
            </li>
            <li>
              On a phone, you can also{" "}
              <a className="text-brand-blue underline" href={secret.uri}>
                open the setup link
              </a>
              .
            </li>
            <li>Enter the 6-digit code the app shows.</li>
          </ol>
          <form noValidate aria-label="Confirm code" onSubmit={confirm} className="space-y-4">
            <Field id="mfa-code" label="6-digit code">
              <OtpField id="mfa-code" value={code} onChange={setCode} />
            </Field>
            <Button type="submit" size="lg" disabled={pending}>
              {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
              Turn on
            </Button>
          </form>
        </Box>
      )}

      {status.enrolled && (
        <Box title="Two-step verification is on">
          <p className="text-sm text-ink">
            You have {status.recovery_codes_remaining} unused recovery {status.recovery_codes_remaining === 1 ? "code" : "codes"}.
          </p>
          <form noValidate aria-label="Manage two-step verification" className="space-y-4">
            <Field id="mfa-manage-code" label="Current 6-digit code" hint="Needed to make changes">
              <Input id="mfa-manage-code" inputMode="numeric" autoComplete="one-time-code" className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" variant="outline" size="lg" onClick={regenerate} disabled={pending}>
                Get new recovery codes
              </Button>
              {!status.required && (
                <Button type="submit" variant="outline" size="lg" onClick={turnOff} disabled={pending}>
                  Turn off
                </Button>
              )}
            </div>
            {status.required && <p className="text-xs text-cool-grey">Two-step verification can&apos;t be turned off for accounts with staff access.</p>}
          </form>
        </Box>
      )}
    </div>
  );
}
