"use client";

import { usePathname } from "next/navigation";

import { hasOwnChrome } from "./chrome";

/** Renders its children except on pages that draw their own chrome. */
export function PublicOnly({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  return hasOwnChrome(pathname) ? null : <>{children}</>;
}
