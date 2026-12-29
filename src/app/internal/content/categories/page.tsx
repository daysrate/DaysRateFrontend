import type { Metadata } from "next";

import { CategoryManager } from "@/components/internal/categories";
import { RoleGate, StaffShell } from "@/components/internal/staff-shell";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Academy categories", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal/content/categories");
  return (
    <StaffShell area="/internal/content" title="Academy categories" intro="Group Academy articles. An article can't be created until at least one category exists.">
      <RoleGate need="content_author"><CategoryManager /></RoleGate>
    </StaffShell>
  );
}
