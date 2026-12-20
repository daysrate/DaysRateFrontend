import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Disclaimer } from "./disclaimer";
import { FOOTER_GROUPS } from "./nav-links";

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
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-4">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.heading}>
                <h2 className="font-semibold text-white">{group.heading}</h2>
                <ul className="mt-3 space-y-2">
                  {group.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-white/75 hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <Disclaimer />
          <p className="text-xs text-white/50">© {new Date().getFullYear()} Days Rate Inc.</p>
        </div>
      </div>
    </footer>
  );
}
