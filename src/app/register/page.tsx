import type { Metadata } from "next";
import Link from "next/link";

import { AuthShell } from "@/components/auth/field";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create an account", robots: { index: false } };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create your account"
      aside={
        <>
          Already have one?{" "}
          <Link href="/sign-in" className="font-medium text-brand-blue hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthShell>
  );
}
