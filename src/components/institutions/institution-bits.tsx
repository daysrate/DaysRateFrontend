import { BadgeCheck } from "lucide-react";

import { cn } from "@/lib/utils";

export function InstitutionLogo({ name, logo, className }: { name: string; logo: string | null; className?: string }) {
  if (logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- logo dimensions are unknown; served from the API origin
      <img src={logo} alt="" className={cn("size-12 shrink-0 rounded-lg border border-border bg-white object-contain", className)} loading="lazy" />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn("flex size-12 shrink-0 items-center justify-center rounded-lg bg-pale-blue text-lg font-semibold text-brand-blue", className)}
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Only rendered for institutions the directory API returned, which are all VERIFIED. */
export function VerifiedBadge({ since }: { since?: string | null }) {
  const date = since ? new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric" }).format(new Date(since)) : null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-pale-blue px-2 py-0.5 text-xs font-medium text-brand-blue">
      <BadgeCheck className="size-3.5" aria-hidden="true" />
      Verified{date ? ` since ${date}` : ""}
    </span>
  );
}
