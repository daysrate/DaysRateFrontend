"use client";

import Link from "next/link";

import { Card } from "@/components/portal/parts";
import { useStaffRoles } from "./use-internal";

export function ContentHome() {
  const roles = useStaffRoles().data;
  if (!roles) return null;
  const tiles = [
    { href: "/internal/content/articles", title: "Academy articles", text: "Guides, lessons and FAQs readers see in the Academy.", show: roles.content_author },
    { href: "/internal/content/categories", title: "Academy categories", text: "Group Academy articles. Add the first one before writing.", show: roles.content_author },
    { href: "/internal/content/reports", title: "Market reports", text: "Reports with figures calculated from stored quotations.", show: roles.market_analyst || roles.content_editor },
  ].filter((t) => t.show);
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {tiles.map((t) => <li key={t.href}><Link href={t.href} className="block h-full"><Card title={t.title} className="h-full hover:border-brand-blue"><p className="text-sm text-cool-grey">{t.text}</p></Card></Link></li>)}
    </ul>
  );
}
