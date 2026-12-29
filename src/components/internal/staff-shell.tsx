"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { Notice } from "@/components/portal/parts";
import type { StaffRoles } from "@/lib/internal/types";
import { useStaffRoles } from "./use-internal";

export type RoleName = Exclude<keyof StaffRoles, "any">;

const AREAS = [
  { href: "/internal/compliance", label: "Compliance", allow: (r: { compliance: boolean }) => r.compliance },
  { href: "/internal/finance", label: "Finance", allow: (r: { finance: boolean }) => r.finance },
  { href: "/internal/partners", label: "Partners", allow: (r: { platform_admin: boolean; finance: boolean; compliance: boolean }) => r.platform_admin || r.finance || r.compliance },
  { href: "/internal/content", label: "Content", allow: (r: { content_author: boolean }) => r.content_author },
  { href: "/internal/analyst", label: "Market data", allow: (r: { market_analyst: boolean }) => r.market_analyst },
  { href: "/internal/activity", label: "Activity", allow: (r: { platform_admin: boolean }) => r.platform_admin },
];

/** Staff navigation. It only shows what the person's roles allow; the backend still enforces every action. */
export function StaffShell({ area, title, intro, children }: { area: string; title: string; intro?: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const roles = useStaffRoles();
  const open = (href: string) => (href === area ? true : pathname.startsWith(href));
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 py-8 sm:py-10 page-x">
      <div>
        <Link href="/internal" className="text-sm text-brand-blue hover:underline">← Staff tools</Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-cool-grey">{intro}</p>}
      </div>
      {roles.data && (
        <nav aria-label="Staff areas" className="flex gap-1 overflow-x-auto border-b border-border">
          {AREAS.filter((a) => a.allow(roles.data)).map((a) => (
            <Link key={a.href} href={a.href} aria-current={open(a.href) && pathname.startsWith(a.href) ? "page" : undefined}
              className={cn("whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium", pathname.startsWith(a.href) ? "border-brand-blue text-brand-blue" : "border-transparent text-ink hover:text-brand-blue")}>
              {a.label}
            </Link>
          ))}
        </nav>
      )}
      {roles.error ? <Notice tone="bad">{roles.error.message}</Notice> : roles.data && !roles.data.any ? <Notice tone="warn">Your account has no staff role, so there is nothing for you here.</Notice> : children}
    </div>
  );
}

/** Wrap an area's content so a person without that role sees why, not a wall of errors. Any one of the named roles is enough. */
export function RoleGate({ need, children }: { need: RoleName | RoleName[]; children: React.ReactNode }) {
  const roles = useStaffRoles();
  if (!roles.data) return null;
  const names = Array.isArray(need) ? need : [need];
  return names.some((n) => roles.data[n]) ? <>{children}</> : <Notice tone="warn">Your role doesn&apos;t include this area.</Notice>;
}
