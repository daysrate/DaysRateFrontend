import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PartnerCase } from "@/components/internal/partners";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Partner", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  await requireUser(`/internal/partners/${id}`);
  return (
    <StaffShell area="/internal/partners" title="Partner">
      <RoleGate need={["platform_admin", "finance", "compliance"]}><PartnerCase id={Number(id)} /></RoleGate>
    </StaffShell>
  );
}
