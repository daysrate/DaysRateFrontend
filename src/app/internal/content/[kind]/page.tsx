import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EditorialList } from "@/components/internal/editorial";
import { KINDS, type Kind } from "@/lib/internal/kinds";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Content", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  if (!(kind in KINDS)) notFound();
  await requireUser(`/internal/content/${kind}`);
  return (
    <StaffShell area="/internal/content" title={KINDS[kind as Kind].plural}>
      <RoleGate need={kind === "articles" ? "content_author" : ["market_analyst", "content_editor"]}><EditorialList kind={kind as Kind} /></RoleGate>
    </StaffShell>
  );
}
