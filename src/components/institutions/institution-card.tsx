import Link from "next/link";
import { ChevronRight } from "lucide-react";

import type { DirectoryInstitution } from "@/lib/api/types";
import { formatAge } from "@/lib/format";
import { InstitutionLogo, VerifiedBadge } from "./institution-bits";

const MAX_CURRENCIES = 6;

/**
 * Directory card: who the provider is, how many pairs it has a current
 * rate for, when it last published, and how its money arrives. Every
 * figure comes from the provider's current rates; none are estimated.
 */
export function InstitutionCard({ institution }: { institution: DirectoryInstitution }) {
  const { slug, display_name, logo, institution_type_label, country, supported_currencies, branch_count, description } = institution;
  const extra = supported_currencies.length - MAX_CURRENCIES;
  const pairs = institution.current_pairs;
  const updated = institution.rates_updated_at;
  const methods = institution.delivery_methods ?? [];

  return (
    <article className="group relative flex h-full flex-col rounded-xl border border-line bg-white p-5 transition-shadow focus-within:ring-3 focus-within:ring-ring/40 hover:border-brand-blue/40 hover:shadow-md">
      <div className="flex items-start gap-3">
        <InstitutionLogo name={display_name} logo={logo} />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-navy">
            <Link href={`/institutions/${slug}`} className="outline-none after:absolute after:inset-0 after:rounded-xl">
              {display_name}
            </Link>
          </h2>
          <p className="text-sm text-cool-grey">
            {institution_type_label} · {country.name} ·{" "}
            {branch_count === 0 ? "No listed branches" : `${branch_count} verified ${branch_count === 1 ? "branch" : "branches"}`}
          </p>
        </div>
        <ChevronRight className="size-5 shrink-0 text-cool-grey transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>

      {description && <p className="mt-3 line-clamp-2 text-sm text-ink">{description}</p>}

      {pairs !== undefined && (
        <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 text-sm">
          <div>
            <dt className="text-xs text-cool-grey">Pairs with a current rate</dt>
            <dd className="figures mt-0.5 font-semibold text-navy">{pairs}</dd>
          </div>
          <div>
            <dt className="text-xs text-cool-grey">Rates updated</dt>
            <dd className="mt-0.5 font-semibold text-navy">{updated ? <time dateTime={updated}>{formatAge(updated)}</time> : "No current rate"}</dd>
          </div>
        </dl>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-4">
        <VerifiedBadge />
        {methods.map((m) => (
          <span key={m.value} className="rounded bg-surface px-1.5 py-0.5 text-xs font-medium text-ink">
            {m.label}
          </span>
        ))}
      </div>

      {supported_currencies.length > 0 && (
        <div className="mt-3">
          <p className="sr-only">Currencies</p>
          <p className="flex flex-wrap gap-1.5">
            {supported_currencies.slice(0, MAX_CURRENCIES).map((code) => (
              <span key={code} className="figures rounded border border-line px-1.5 py-0.5 text-xs text-cool-grey">
                {code}
              </span>
            ))}
            {extra > 0 && <span className="px-1 py-0.5 text-xs text-cool-grey">+{extra} more</span>}
          </p>
        </div>
      )}
    </article>
  );
}
