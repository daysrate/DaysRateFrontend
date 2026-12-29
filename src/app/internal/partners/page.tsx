import type { Metadata } from "next";

import { PartnerQueue } from "@/components/internal/partners";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Partners", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/partners");
  return (
    <StaffShell area="/internal/partners" title="Partners" intro="Applications and where each partner stands. Nothing is marked live without evidence.">
      <RoleGate need={["platform_admin", "finance", "compliance"]}><PartnerQueue /></RoleGate>
    </StaffShell>
  );
}
