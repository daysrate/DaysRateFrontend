"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

/** "Sign in" or "Account" depending on whether a live session cookie exists. */
export function AccountLink({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  // The header outlives page changes, so check again after every navigation (sign-in, sign-out).
  useEffect(() => {
    let live = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { authenticated: false }))
      .then((d: { authenticated?: boolean }) => live && setAuthenticated(d.authenticated === true))
      .catch(() => live && setAuthenticated(false));
    return () => {
      live = false;
    };
  }, [pathname]);
  if (authenticated === null) return null;
  return (
    <Link href={authenticated ? "/account" : "/sign-in"} onClick={onNavigate} className={className ?? "whitespace-nowrap text-sm font-medium text-ink hover:text-brand-blue"}>
      {authenticated ? "Account" : "Sign in"}
    </Link>
  );
}
