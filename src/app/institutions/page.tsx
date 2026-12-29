import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, SearchX } from "lucide-react";

import { DirectoryFilters, type DirectoryParams } from "@/components/institutions/directory-filters";
import { PageHero } from "@/components/content/page-parts";
import { InstitutionCard } from "@/components/institutions/institution-card";
import { buttonVariants } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { getDirectory, getDirectoryFilters } from "@/lib/api/endpoints";
import type { DirectoryFilters as Options, DirectoryInstitution, Paginated } from "@/lib/api/types";
import { directoryHref, parseDirectoryParams } from "@/lib/directory-params";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Verified providers",
  description: "Banks, bureaux de change and money transfer providers verified by Days Rate's compliance team.",
};

const PAGE_SIZE = 24;
const EMPTY_OPTIONS: Options = { types: [], countries: [], currencies: [] };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function InstitutionsPage({ searchParams }: { searchParams: SearchParams }) {
  const { page, ...filters } = parseDirectoryParams(await searchParams);
  const filtered = Object.values(filters).some(Boolean);

  const [listResult, optionsResult] = await Promise.allSettled([getDirectory({ ...filters, page }), getDirectoryFilters()]);
  const options = optionsResult.status === "fulfilled" ? optionsResult.value : EMPTY_OPTIONS;

  return (
    <>
      <PageHero eyebrow="Providers" title="Verified providers">
        <p>
          Every provider here is licensed for the services it offers, checked by our compliance team before its rates go live. We list them; we
          don&apos;t hold accounts with them on your behalf.
        </p>
      </PageHero>

      <div className="bg-surface">
        <div className="container-page space-y-6 py-8">
          <DirectoryFilters options={options} current={filters} total={listResult.status === "fulfilled" ? listResult.value.count : null} />
          <Results result={listResult} page={page} filters={filters} filtered={filtered} />
          <section aria-labelledby="listing-heading" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-white px-5 py-4">
            <div className="max-w-2xl">
              <h2 id="listing-heading" className="font-semibold text-navy">
                How a provider gets listed
              </h2>
              <p className="mt-1 text-sm text-cool-grey">
                Licence and company documents are checked, then rates are published under the Verified badge. A paid placement is labelled and never
                changes the ranking. Verification confirms what a provider has shown us; it is not an endorsement.
              </p>
            </div>
            <Link href="/for-institutions" className="text-sm font-semibold text-brand-blue hover:text-navy">
              How listing works →
            </Link>
          </section>
        </div>
      </div>
    </>
  );
}

function Results({
  result,
  page,
  filters,
  filtered,
}: {
  result: PromiseSettledResult<Paginated<DirectoryInstitution>>;
  page: number;
  filters: DirectoryParams;
  filtered: boolean;
}) {
  if (result.status === "rejected") {
    // A page past the end is a 404 from DRF; treat it as "nothing here".
    const outOfRange = result.reason instanceof ApiError && result.reason.status === 404 && page > 1;
    if (!outOfRange) {
      return (
        <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white px-6 py-12 text-center">
          <AlertTriangle className="size-8 text-gold-deep" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-navy">The directory is temporarily unavailable</h2>
          <p className="text-sm text-cool-grey">Please try again in a moment.</p>
        </div>
      );
    }
  }

  const data = result.status === "fulfilled" ? result.value : null;
  if (!data || data.results.length === 0) {
    return (
      <div role="status" className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white px-6 py-12 text-center">
        <SearchX className="size-8 text-cool-grey" aria-hidden="true" />
        <h2 className="text-lg font-semibold text-navy">{filtered ? "No institutions match your search" : "No institutions listed yet"}</h2>
        {filtered && (
          <Link href="/institutions" className={buttonVariants({ variant: "outline" })}>
            Clear filters
          </Link>
        )}
      </div>
    );
  }

  const pages = Math.max(1, Math.ceil(data.count / PAGE_SIZE));
  return (
    <section aria-labelledby="results-count" className="space-y-5">
      <p id="results-count" className="text-sm text-cool-grey" aria-live="polite">
        {data.count} verified {data.count === 1 ? "institution" : "institutions"}
        {pages > 1 && ` · page ${page} of ${pages}`}
      </p>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.results.map((institution) => (
          <li key={institution.slug}>
            <InstitutionCard institution={institution} />
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-3">
          <PageLink href={directoryHref({ ...filters, page: page - 1 })} disabled={!data.previous}>
            Previous
          </PageLink>
          <PageLink href={directoryHref({ ...filters, page: page + 1 })} disabled={!data.next}>
            Next
          </PageLink>
        </nav>
      )}
    </section>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: React.ReactNode }) {
  if (disabled) {
    return (
      <span aria-disabled="true" className={cn(buttonVariants({ variant: "outline" }), "pointer-events-none opacity-50")}>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className={buttonVariants({ variant: "outline" })}>
      {children}
    </Link>
  );
}
