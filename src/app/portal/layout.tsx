import type { Metadata } from "next";

import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Institution portal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/portal");
  // The institution list and registration sit in the public site; an
  // institution's own pages bring their full-screen workspace (InstitutionShell).
  return <>{children}</>;
}
