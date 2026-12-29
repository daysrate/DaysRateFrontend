import type { Metadata } from "next";

import { SecurityPanel } from "@/components/auth/security-panel";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Account security", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function SecurityPage() {
  const user = await requireUser("/account/security");
  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:py-12">
      <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Account security</h1>
      <p className="mt-2 mb-6 text-cool-grey">Protect your sign-in with a code from your phone.</p>
      <SecurityPanel setupRequired={user.mfa_setup_required === true} />
    </div>
  );
}
