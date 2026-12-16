import Link from "next/link";
import { ChevronRight, MapPin, Store } from "lucide-react";

import type { DirectoryInstitution } from "@/lib/api/types";
import { InstitutionLogo, VerifiedBadge } from "./institution-bits";

const MAX_CURRENCIES = 6;

export function InstitutionCard({ institution }: { institution: DirectoryInstitution }) {
  const { slug, display_name, logo, institution_type_label, country, supported_currencies, branch_count, description } =
    institution;
  const extra = supported_currencies.length - MAX_CURRENCIES;

  return (
    <article className="group relative flex h-full flex-col rounded-xl border border-border bg-white p-5 transition-shadow hover:shadow-md focus-within:ring-3 focus-within:ring-ring/40">
      <div className="flex items-start gap-3">
        <InstitutionLogo name={display_name} logo={logo} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-navy">
            <Link href={`/institutions/${slug}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
              {display_name}
            </Link>
          </h2>
          <p className="text-sm text-cool-grey">{institution_type_label}</p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-cool-grey transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>

      <div className="mt-3">
        <VerifiedBadge />
      </div>

      {description && <p className="mt-3 line-clamp-2 text-sm text-ink">{description}</p>}

      <dl className="mt-auto space-y-2 pt-4 text-sm">
        <div className="flex items-center gap-2 text-cool-grey">
          <MapPin className="size-4" aria-hidden="true" />
          <dt className="sr-only">Country</dt>
          <dd>{country.name}</dd>
        </div>
        <div className="flex items-center gap-2 text-cool-grey">
          <Store className="size-4" aria-hidden="true" />
          <dt className="sr-only">Branches</dt>
          <dd>
            {branch_count === 0 ? "No listed branches" : `${branch_count} verified ${branch_count === 1 ? "branch" : "branches"}`}
          </dd>
        </div>
        {supported_currencies.length > 0 && (
          <div>
            <dt className="sr-only">Currencies</dt>
            <dd className="flex flex-wrap gap-1.5">
              {supported_currencies.slice(0, MAX_CURRENCIES).map((code) => (
                <span key={code} className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-ink">
                  {code}
                </span>
              ))}
              {extra > 0 && <span className="px-1 py-0.5 text-xs text-cool-grey">+{extra} more</span>}
            </dd>
          </div>
        )}
      </dl>
    </article>
  );
}
