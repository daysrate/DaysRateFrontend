import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { Disclaimer } from "./disclaimer";
import { FOOTER_GROUPS } from "./nav-links";

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-[#050f22] text-white">
      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_2fr]">
        <div className="space-y-4">
          <Logo inverted />
          <p className="max-w-xs text-sm text-white/70">
            Compare exchange rates, fees and what actually arrives, from verified providers, before you exchange.
          </p>
        </div>
        <div className="space-y-6">
          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-4">
            {FOOTER_GROUPS.map((group) => (
              <div key={group.heading}>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white/60">{group.heading}</h2>
                <ul className="mt-3 space-y-2">
                  {group.links.map((l) => (
                    <li key={l.href}>
                      <Link href={l.href} className="text-white/85 hover:text-white">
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
