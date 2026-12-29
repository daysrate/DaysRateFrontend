"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, BadgeCheck, Building2, ChartLine, CreditCard, Database, FileCheck, Handshake, LayoutDashboard, Menu, Store, X } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { cn } from "@/lib/utils";
import { INSTITUTION_TYPES } from "@/lib/portal/types";
import { Notice, StatusPill } from "./parts";
import { useInstitution } from "./use-portal";

const TABS = [
  { href: "", label: "Overview", icon: LayoutDashboard },
  { href: "/profile", label: "Profile", icon: Building2 },
  { href: "/verification", label: "Verification", icon: FileCheck },
  { href: "/branches", label: "Branches", icon: Store },
  { href: "/rates", label: "Rates", icon: ChartLine },
  { href: "/billing", label: "Billing", icon: CreditCard },
  { href: "/partner", label: "Partner", icon: Handshake },
  { href: "/data", label: "Data", icon: Database },
];

/**
 * An institution's workspace: a navy side menu (a top bar with a drawer on
 * small screens) and the section on a light surface. The public header and
 * footer are hidden on these pages.
 */
export function InstitutionShell({ id, children }: { id: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const { data, isPending, error } = useInstitution(id);
  const [open, setOpen] = useState(false);
  const base = `/portal/${id}`;
  const name = isPending ? "Loading…" : data ? data.trading_name || data.legal_name : "Institution";
  const current = TABS.find((t) => (t.href === "" ? pathname === base : pathname.startsWith(`${base}${t.href}`)));

  const nav = (
    <nav aria-label="Institution sections" className="space-y-0.5">
      {TABS.map(({ href: suffix, label, icon: Icon }) => {
        const href = `${base}${suffix}`;
        const active = current?.href === suffix;
        return (
          <Link
            key={label}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
              active ? "bg-white/10 text-white" : "text-white/70 hover:bg-white/5 hover:text-white",
            )}
          >
            <Icon className={cn("size-4", active ? "text-gold" : "text-white/50")} aria-hidden="true" />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  const sidebar = (
    <div className="flex h-full flex-col gap-6 p-5">
      <Link href="/" aria-label="Days Rate home" className="block">
        <Logo inverted className="h-7 max-w-full" />
      </Link>
      <div className="rounded-lg bg-white/5 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Institution</p>
        <p className="mt-1 truncate font-semibold text-white">{name}</p>
        {data && <p className="truncate text-xs text-white/60">{INSTITUTION_TYPES[data.institution_type] ?? data.institution_type}</p>}
      </div>
      {nav}
      <div className="mt-auto space-y-2 text-sm">
        <Link href="/portal" className="flex items-center gap-2 text-white/70 hover:text-white">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Your institutions
        </Link>
        <Link href="/account" className="block text-white/70 hover:text-white">
          Your account
        </Link>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 bg-navy lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Institution menu">
          <button type="button" className="absolute inset-0 bg-black/40" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="relative h-full w-72 bg-navy">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-3 rounded p-1 text-white/70 hover:text-white">
              <X className="size-5" />
            </button>
            {sidebar}
          </div>
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white/95 px-4 py-3 backdrop-blur sm:px-8">
          <button type="button" onClick={() => setOpen(true)} aria-label="Open institution menu" className="rounded p-1.5 text-navy hover:bg-surface lg:hidden">
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-cool-grey">{name}</p>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-navy">{current?.label ?? "Institution"}</h1>
              {data && <StatusPill status={data.status} />}
              {data?.status === "VERIFIED" && <BadgeCheck className="size-4 text-brand-blue" aria-label="Verified" />}
            </div>
          </div>
        </header>
        <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-8">
          {error ? (
            <div className="space-y-4">
              <Notice tone="bad">{error.message}</Notice>
              <Link href="/portal" className="text-sm text-brand-blue underline">
                Back to your institutions
              </Link>
            </div>
          ) : (
            children
          )}
        </div>
      </div>
    </div>
  );
}
