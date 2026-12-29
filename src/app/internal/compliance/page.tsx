import type { Metadata } from "next";

import { ComplianceQueue } from "@/components/internal/compliance";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Compliance review", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/compliance");
  return (
    <StaffShell area="/internal/compliance" title="Compliance review" intro="Institutions waiting for verification. Public verification is a compliance decision, never a commercial one.">
      <RoleGate need="compliance"><ComplianceQueue /></RoleGate>
    </StaffShell>
  );
}
