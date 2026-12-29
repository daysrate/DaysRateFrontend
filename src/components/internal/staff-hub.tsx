"use client";

import Link from "next/link";

import { Card, Notice } from "@/components/portal/parts";
import { useStaffRoles } from "./use-internal";

const TILES = [
  { href: "/internal/compliance", title: "Compliance", text: "Review institutions' documents and licences and decide verification.", show: (r: { compliance: boolean }) => r.compliance },
  { href: "/internal/finance", title: "Finance", text: "Invoices, recorded payments, and payments held for review.", show: (r: { finance: boolean }) => r.finance },
  { href: "/internal/partners", title: "Partners", text: "Applications, agreements, integrations and who is live.", show: (r: { platform_admin: boolean; finance: boolean; compliance: boolean }) => r.platform_admin || r.finance || r.compliance },
  { href: "/internal/content", title: "Content", text: "Academy articles and market reports: write, review, publish.", show: (r: { content_author: boolean; market_analyst: boolean }) => r.content_author || r.market_analyst },
  { href: "/internal/analyst", title: "Market data", text: "Data quality, coverage and licensed-data rights.", show: (r: { market_analyst: boolean }) => r.market_analyst },
  { href: "/internal/activity", title: "Staff activity", text: "The audit trail of administrative and security actions.", show: (r: { platform_admin: boolean }) => r.platform_admin },
];

export function StaffHub() {
  const roles = useStaffRoles();
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 py-8 sm:py-10 page-x">
      <h1 className="text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Staff tools</h1>
      {roles.error ? <Notice tone="bad">{roles.error.message}</Notice> : !roles.data ? <p className="text-sm text-cool-grey">Loading…</p> : !roles.data.any ? (
        <Notice tone="warn">Your account has no staff role, so there is nothing for you here.</Notice>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {TILES.filter((t) => t.show(roles.data)).map((t) => (
            <li key={t.href}>
              <Link href={t.href} className="block h-full"><Card title={t.title} className="h-full hover:border-brand-blue"><p className="text-sm text-cool-grey">{t.text}</p></Card></Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
