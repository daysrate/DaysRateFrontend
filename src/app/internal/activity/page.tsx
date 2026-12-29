import type { Metadata } from "next";

import { ActivityReview } from "@/components/internal/activity-review";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Staff activity", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  await requireUser("/internal/activity");
  return (
    <StaffShell area="/internal/activity" title="Staff activity" intro="A read-only record of administrative and security actions. Only platform administrators signed in with two-step verification can see it.">
      <RoleGate need="platform_admin"><ActivityReview /></RoleGate>
    </StaffShell>
  );
}
