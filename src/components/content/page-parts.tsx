import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PageHero({ title, eyebrow, children, actions }: { title: string; eyebrow?: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="bg-navy text-white">
      <div className="container-page flex flex-wrap items-end justify-between gap-6 py-8 sm:py-10">
        <div className="min-w-0">
          {eyebrow && <p className="text-xs font-semibold uppercase tracking-wider text-gold">{eyebrow}</p>}
          <h1 className="mt-1 max-w-3xl text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
          {children && <div className="mt-3 max-w-2xl text-base leading-relaxed text-white/75">{children}</div>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
      </div>
    </div>
  );
}

/** Empty results (status) and failures (alert) look alike but are announced differently. */
export function Notice({
  icon: Icon = AlertTriangle,
  title,
  children,
  failed = false,
}: {
  icon?: LucideIcon;
  title: string;
  children?: React.ReactNode;
  failed?: boolean;
}) {
  return (
    <div
      role={failed ? "alert" : "status"}
      className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white px-6 py-12 text-center"
    >
      <span className={cn("flex size-11 items-center justify-center rounded-full", failed ? "bg-pale-gold text-gold-deep" : "bg-surface text-navy")}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="text-lg font-semibold text-navy">{title}</h2>
      {children && <div className="max-w-lg text-sm text-cool-grey">{children}</div>}
    </div>
  );
}

export function Pager({ previous, next }: { previous: string | null; next: string | null }) {
  if (!previous && !next) return null;
  const item = (href: string | null, label: string) =>
    href ? (
      <Link href={href} className={buttonVariants({ variant: "outline" })}>
        {label}
      </Link>
    ) : (
      <span aria-disabled="true" className={cn(buttonVariants({ variant: "outline" }), "pointer-events-none opacity-50")}>
        {label}
      </span>
    );
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
      {item(previous, "Previous")}
      {item(next, "Next")}
    </nav>
  );
}

export function Breadcrumb({ items }: { items: { href: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-cool-grey">
      <ol className="flex flex-wrap gap-x-2">
        {items.map((item) => (
          <li key={item.href} className="after:ml-2 after:content-['/'] last:after:hidden">
            <Link href={item.href} className="hover:text-brand-blue">
              {item.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
