import type { Metadata } from "next";

import { AuthShell } from "@/components/auth/field";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = { title: "Confirm your email", robots: { index: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <AuthShell title="Check your email">
      <VerifyEmailForm email={email ?? ""} />
    </AuthShell>
  );
}
