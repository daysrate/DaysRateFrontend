import type { Metadata } from "next";

import { FinanceDesk } from "@/components/internal/finance";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Finance", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/finance");
  return (
    <StaffShell area="/internal/finance" title="Finance" intro="Subscription invoices and payments. Days Rate never holds customers' funds; this is only what institutions pay Days Rate.">
      <RoleGate need="finance"><FinanceDesk /></RoleGate>
    </StaffShell>
  );
}
