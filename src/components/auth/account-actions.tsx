"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal, MODAL_CANCEL, MODAL_DANGER } from "@/components/ui/modal";
import { fieldError, post } from "@/lib/auth/client";
import { Field, FormError, inputClass } from "./field";

const message = (data: Record<string, unknown>, fallback: string) => (typeof data.detail === "string" ? data.detail : fallback);

export function AccountActions() {
  const router = useRouter();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [pwError, setPwError] = useState<{ current?: string; next?: string; general?: string }>({});
  const [pwPending, setPwPending] = useState(false);

  const [busy, setBusy] = useState<"out" | "all" | null>(null);
  const [outError, setOutError] = useState<string | null>(null);

  const [delPassword, setDelPassword] = useState("");
  const [delConfirm, setDelConfirm] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);
  const [delPending, setDelPending] = useState(false);
  const [delOpen, setDelOpen] = useState(false);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const errs: typeof pwError = {};
    if (!current) errs.current = "Enter your current password";
    if (next.length < 8) errs.next = "Use at least 8 characters";
    setPwError(errs);
    if (Object.keys(errs).length) return;
    setPwPending(true);
    const result = await post("/api/account/password", { current_password: current, new_password: next });
    setPwPending(false);
    if (result.ok) {
      router.push("/sign-in?changed=1");
      router.refresh();
      return;
    }
    setPwError({
      current: fieldError(result.data, "current_password"),
      next: fieldError(result.data, "new_password"),
      general: !fieldError(result.data, "current_password") && !fieldError(result.data, "new_password") ? message(result.data, "We couldn't change your password. Please try again.") : undefined,
    });
  }

  async function signOut(all: boolean) {
    setBusy(all ? "all" : "out");
    setOutError(null);
    const result = await post(all ? "/api/auth/logout-all" : "/api/auth/logout", {});
    setBusy(null);
    if (result.ok) {
      router.push("/");
      router.refresh();
    } else setOutError(message(result.data, "We couldn't sign you out. Please try again."));
  }

  async function deleteAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!delPassword || !delConfirm) {
      setDelError("Enter your password and tick the box to confirm.");
      return;
    }
    setDelPending(true);
    setDelError(null);
    const result = await post("/api/account/delete", { password: delPassword });
    setDelPending(false);
    if (result.ok) {
      router.push("/");
      router.refresh();
    } else setDelError(fieldError(result.data, "password") ?? message(result.data, "We couldn't delete your account. Please try again."));
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="pw-heading" className="rounded-xl border border-border bg-white p-5 sm:p-6">
        <h2 id="pw-heading" className="text-lg font-semibold text-navy">Change password</h2>
        <p className="mt-1 text-sm text-cool-grey">You&apos;ll be signed out of every device and asked to sign in again.</p>
        <form noValidate aria-label="Change password" onSubmit={changePassword} className="mt-4 space-y-5">
          <Field id="current_password" label="Current password" error={pwError.current}>
            <Input id="current_password" type="password" autoComplete="current-password" className={inputClass} aria-invalid={!!pwError.current} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
          <Field id="new_password" label="New password" error={pwError.next}>
            <Input id="new_password" type="password" autoComplete="new-password" className={inputClass} aria-invalid={!!pwError.next} value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          {pwError.general && <FormError>{pwError.general}</FormError>}
          <Button type="submit" size="lg" disabled={pwPending}>
            {pwPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Change password
          </Button>
        </form>
      </section>

      <section aria-labelledby="sessions-heading" className="rounded-xl border border-border bg-white p-5 sm:p-6">
        <h2 id="sessions-heading" className="text-lg font-semibold text-navy">Sessions</h2>
        <p className="mt-1 text-sm text-cool-grey">Sign out here, or end every session on every device.</p>
        {outError && <div className="mt-3"><FormError>{outError}</FormError></div>}
        <div className="mt-4 flex flex-wrap gap-3">
          <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => signOut(false)}>Sign out</Button>
          <Button variant="outline" size="lg" disabled={busy !== null} onClick={() => signOut(true)}>Sign out everywhere</Button>
        </div>
      </section>

      <section aria-labelledby="delete-heading" className="rounded-xl border border-destructive/30 bg-white p-5 sm:p-6">
        <h2 id="delete-heading" className="text-lg font-semibold text-destructive">Delete account</h2>
        <p className="mt-1 text-sm text-cool-grey">This permanently deletes your Days Rate account and can&apos;t be undone.</p>
        <Button
          variant="outline"
          size="lg"
          className="mt-4 border-destructive/40 text-destructive hover:bg-destructive/5 hover:text-destructive"
          onClick={() => {
            setDelPassword("");
            setDelConfirm(false);
            setDelError(null);
            setDelOpen(true);
          }}
        >
          Delete my account
        </Button>
        <Modal
          open={delOpen}
          onClose={() => setDelOpen(false)}
          busy={delPending}
          size="sm"
          icon={Trash2}
          title="Delete your Days Rate account?"
          description="This can't be undone."
          onSubmit={deleteAccount}
          footer={
            <>
              <button type="button" className={MODAL_CANCEL} disabled={delPending} onClick={() => setDelOpen(false)}>
                Cancel
              </button>
              <button type="submit" className={MODAL_DANGER} disabled={delPending}>
                {delPending && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                Delete my account
              </button>
            </>
          }
        >
          <div className="space-y-5">
            <p className="text-sm text-ink">Your watchlist, rate alerts and connected phones are deleted with it, and you&apos;re signed out everywhere.</p>
            <Field id="delete_password" label="Your password">
              <Input id="delete_password" type="password" autoComplete="current-password" className={inputClass} value={delPassword} onChange={(e) => setDelPassword(e.target.value)} />
            </Field>
            <label className="flex items-start gap-2 text-sm text-ink">
              <input type="checkbox" className="mt-1" checked={delConfirm} onChange={(e) => setDelConfirm(e.target.checked)} />
              I understand my account will be deleted permanently.
            </label>
            {delError && <FormError>{delError}</FormError>}
          </div>
        </Modal>
      </section>
    </div>
  );
}
