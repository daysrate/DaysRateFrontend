"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";

import { AccountLink } from "@/components/auth/account-link";
import { Logo } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { hasOwnChrome } from "./chrome";
import { MAIN_NAV } from "./nav-links";

function isCurrent(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({ href, label, ready, current, onNavigate }: { href: string; label: string; ready: boolean; current: boolean; onNavigate?: () => void }) {
  if (!ready) {
    return (
      <span className="cursor-default whitespace-nowrap text-sm text-cool-grey/70" aria-disabled="true">
        {label}
        <span className="sr-only"> (coming soon)</span>
      </span>
    );
  }
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={cn("whitespace-nowrap text-sm font-medium hover:text-brand-blue", current ? "text-brand-blue" : "text-ink")}
    >
      {label}
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname() ?? "/";
  const [open, setOpen] = useState(false);
  if (hasOwnChrome(pathname)) return null;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="container-page flex h-16 items-center gap-8">
        <Link href="/" aria-label="Days Rate home" className="shrink-0">
          <Logo className="h-8" />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-6 lg:flex">
          {MAIN_NAV.map((link) => (
            <NavItem key={link.href} {...link} current={isCurrent(pathname, link.href)} />
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-5 lg:flex">
          <Link href="/for-institutions" className="whitespace-nowrap text-sm font-medium text-cool-grey hover:text-brand-blue">
            For institutions
          </Link>
          <AccountLink />
          <Link href="/compare" className={cn(buttonVariants({ size: "lg" }), "bg-brand-blue px-4 font-semibold hover:bg-navy")}>
            Compare rates
          </Link>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="ghost" size="icon-lg" className="ml-auto lg:hidden" aria-label="Open menu" />}>
            <Menu />
          </SheetTrigger>
          <SheetContent side="right" className="w-72">
            <SheetHeader>
              <SheetTitle>
                <Logo className="h-7" />
              </SheetTitle>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col gap-4 px-4">
              {MAIN_NAV.map((link) => (
                <NavItem key={link.href} {...link} current={isCurrent(pathname, link.href)} onNavigate={() => setOpen(false)} />
              ))}
              <Link href="/for-institutions" onClick={() => setOpen(false)} className="text-sm font-medium text-ink hover:text-brand-blue">
                For institutions
              </Link>
              <AccountLink onNavigate={() => setOpen(false)} className="text-sm font-medium text-ink hover:text-brand-blue" />
              <Link href="/compare" onClick={() => setOpen(false)} className={cn(buttonVariants({ size: "lg" }), "mt-2 bg-brand-blue font-semibold")}>
                Compare rates
              </Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
