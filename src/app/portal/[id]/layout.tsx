import { notFound } from "next/navigation";

import { InstitutionShell } from "@/components/portal/institution-shell";

export default async function InstitutionLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  return <InstitutionShell id={Number(id)}>{children}</InstitutionShell>;
}
