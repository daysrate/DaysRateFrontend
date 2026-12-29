import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EditorialItemView } from "@/components/internal/editorial";
import { KINDS, type Kind } from "@/lib/internal/kinds";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Edit", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind, id } = await params;
  if (!(kind in KINDS) || !/^\d+$/.test(id)) notFound();
  await requireUser(`/internal/content/${kind}/${id}`);
  return (
    <StaffShell area="/internal/content" title={`Edit ${KINDS[kind as Kind].singular}`}>
      <RoleGate need={kind === "articles" ? "content_author" : ["market_analyst", "content_editor"]}><EditorialItemView kind={kind as Kind} id={Number(id)} /></RoleGate>
    </StaffShell>
  );
}
