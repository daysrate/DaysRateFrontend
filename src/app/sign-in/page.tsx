import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/field";
import { SignInForm } from "@/components/auth/sign-in-form";
import { safeNext } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; changed?: string }> }) {
  const { next, changed } = await searchParams;
  return (
    <AuthShell
      title="Sign in"
      aside={
        <>
          New to Days Rate?{" "}
          <Link href="/register" className="font-medium text-brand-blue hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      {changed && (
        <p role="status" className="mb-4 rounded-lg bg-pale-blue px-3 py-2 text-sm text-navy">
          Your password was changed. Sign in with your new password.
        </p>
      )}
      <SignInForm next={safeNext(next)} />
    </AuthShell>
  );
}
