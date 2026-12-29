import type { Metadata } from "next";

import { ContentHome } from "@/components/internal/content-home";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Content", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/content");
  return (
    <StaffShell area="/internal/content" title="Content" intro="Everything readers see goes through draft, review and publish, with every change kept.">
      <RoleGate need={["content_author", "market_analyst"]}><ContentHome /></RoleGate>
    </StaffShell>
  );
}
