"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";

import { Logo } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { MAIN_NAV } from "./nav-links";

function NavItem({ href, label, ready, onNavigate }: { href: string; label: string; ready: boolean; onNavigate?: () => void }) {
  if (!ready) {
    return (
      <span className="cursor-default whitespace-nowrap text-sm text-cool-grey/70" aria-disabled="true">
        {label}
        <span className="sr-only"> (coming soon)</span>
      </span>
    );
  }
  return (
    <Link href={href} onClick={onNavigate} className="whitespace-nowrap text-sm font-medium text-ink hover:text-brand-blue">
      {label}
    </Link>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-4 sm:px-6">
        <Link href="/" aria-label="Days Rate home">
          <Logo />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 xl:flex">
          {MAIN_NAV.map((link) => (
            <NavItem key={link.href} {...link} />
          ))}
        </nav>

        <div className="hidden items-center gap-2 xl:flex">
          <Button variant="outline" size="lg" disabled>
            For Institutions
            <span className="sr-only"> (coming soon)</span>
          </Button>
          <Link href="/compare" className={buttonVariants({ size: "lg" })}>
            Compare Rates
          </Link>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger render={<Button variant="ghost" size="icon-lg" className="xl:hidden" aria-label="Open menu" />}>
            <Menu />
          </SheetTrigger>
          <SheetContent side="right" className="w-72">
            <SheetHeader>
              <SheetTitle>
                <Logo />
              </SheetTitle>
            </SheetHeader>
            <nav aria-label="Mobile" className="flex flex-col gap-4 px-4">
              {MAIN_NAV.map((link) => (
                <NavItem key={link.href} {...link} onNavigate={() => setOpen(false)} />
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}
