import type { Metadata } from "next";

import { ComplianceCase } from "@/components/internal/compliance";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Verification case", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/internal/compliance/${id}`);
  return (
    <StaffShell area="/internal/compliance" title="Verification case">
      <RoleGate need="compliance"><ComplianceCase id={Number(id)} /></RoleGate>
    </StaffShell>
  );
}
