import type { Metadata } from "next";

import { BranchQueue } from "@/components/internal/branches";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Branch review", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/compliance/branches");
  return (
    <StaffShell area="/internal/compliance" title="Branch review" intro="Only a verified branch can publish rates. Decide new and changed branches here, whether or not the institution has just been verified.">
      <RoleGate need="compliance"><BranchQueue /></RoleGate>
    </StaffShell>
  );
}
