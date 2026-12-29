import type { Metadata } from "next";

import { AnalystDesk } from "@/components/internal/analyst";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Market data", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/analyst");
  return (
    <StaffShell area="/internal/analyst" title="Market data" intro="Data quality, coverage and licensing rights behind the market-intelligence pages.">
      <RoleGate need="market_analyst"><AnalystDesk /></RoleGate>
    </StaffShell>
  );
}
