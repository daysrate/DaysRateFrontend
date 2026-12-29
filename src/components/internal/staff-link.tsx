"use client";

import Link from "next/link";

import { useStaffRoles } from "./use-internal";

/** Shown only to people with a staff role. */
export function StaffLink() {
  const roles = useStaffRoles();
  if (!roles.data?.any) return null;
  return (
    <p className="mt-2 text-sm">
      <Link href="/internal" className="font-medium text-brand-blue hover:underline">Staff tools</Link>
    </p>
  );
}
