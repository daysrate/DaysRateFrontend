import type { Metadata } from "next";

import { StaffHub } from "@/components/internal/staff-hub";
import { requireUser } from "@/lib/auth/user";

export const metadata: Metadata = { title: "Staff tools", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  await requireUser("/internal");
  return <StaffHub />;
}
