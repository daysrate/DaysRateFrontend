import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Disclaimer } from "./disclaimer";
import { MAIN_NAV } from "./nav-links";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-navy text-white">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-4">
          <Logo inverted />
          <p className="max-w-xs text-sm text-white/70">
            Compare exchange rates, fees and expected payouts from verified providers before you trade.
          </p>
        </div>
        <div className="space-y-6">
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {MAIN_NAV.filter((l) => l.ready).map((l) => (
              <Link key={l.href} href={l.href} className="text-white/85 hover:text-white">
                {l.label}
              </Link>
            ))}
          </nav>
          <Disclaimer />
          <p className="text-xs text-white/50">© {new Date().getFullYear()} Days Rate Inc.</p>
        </div>
      </div>
    </footer>
  );
}
