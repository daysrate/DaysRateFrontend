import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { cache } from "react";

import { BranchList } from "@/components/institutions/branch-list";
import { InstitutionLogo, VerifiedBadge } from "@/components/institutions/institution-bits";
import { InstitutionRates } from "@/components/institutions/institution-rates";
import { ApiError } from "@/lib/api/client";
import { getInstitution } from "@/lib/api/endpoints";

type Params = Promise<{ slug: string }>;

// One backend call per request, shared by metadata and the page.
const load = cache(async (slug: string) => {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(slug)) notFound();
  try {
    return await getInstitution(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const institution = await load((await params).slug);
  return {
    title: `${institution.display_name} — ${institution.institution_type_label}`,
    description:
      institution.description.slice(0, 160) ||
      `${institution.display_name} is a verified ${institution.institution_type_label.toLowerCase()} in ${institution.country.name}.`,
  };
}

export default async function InstitutionPage({ params }: { params: Params }) {
  const institution = await load((await params).slug);
  const facts: [string, React.ReactNode][] = [
    ["Type", institution.institution_type_label],
    ["Country", institution.country.name],
    ["Regulator", institution.regulator],
    ["Licence number", institution.licence_number],
    ["Company registration", institution.registration_number],
    ["Established", institution.year_established],
  ].filter(([, v]) => v) as [string, React.ReactNode][];

  const contact: [string, React.ReactNode][] = [];
  if (institution.website_url) {
    contact.push([
      "Website",
      <a key="web" href={institution.website_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 break-all text-brand-blue hover:underline">
        {new URL(institution.website_url).host}
        <ExternalLink className="size-3.5 shrink-0" aria-hidden="true" />
        <span className="sr-only">(opens in a new tab)</span>
      </a>,
    ]);
  }
  if (institution.business_email) {
    contact.push(["Email", <a key="email" href={`mailto:${institution.business_email}`} className="break-all text-brand-blue hover:underline">{institution.business_email}</a>]);
  }
  if (institution.business_phone) {
    contact.push(["Phone", <a key="tel" href={`tel:${institution.business_phone.replace(/[^\d+]/g, "")}`} className="text-brand-blue hover:underline">{institution.business_phone}</a>]);
  }
  if (institution.registered_address) {
    contact.push(["Registered address", <span key="addr" className="whitespace-pre-line">{institution.registered_address}</span>]);
  }

  return (
    <>
      <div className="border-b border-border bg-pale-blue/50">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
          <Link href="/institutions" className="inline-flex items-center gap-1 text-sm font-medium text-brand-blue hover:underline">
            <ChevronLeft className="size-4" aria-hidden="true" />
            All institutions
          </Link>
          <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
            <InstitutionLogo name={institution.display_name} logo={institution.logo} className="size-16 text-2xl" />
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-navy">{institution.display_name}</h1>
              {institution.legal_name !== institution.display_name && (
                <p className="text-sm text-cool-grey">{institution.legal_name}</p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-cool-grey">
                <VerifiedBadge since={institution.verified_at} />
                <span>
                  {institution.institution_type_label} · {institution.country.name}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-10">
          {institution.description && (
            <section aria-labelledby="about">
              <h2 id="about" className="text-xl font-semibold text-navy">About</h2>
              <p className="mt-3 max-w-3xl whitespace-pre-line leading-relaxed text-ink">{institution.description}</p>
            </section>
          )}

          <section aria-labelledby="rates">
            <h2 id="rates" className="text-xl font-semibold text-navy">Current rates</h2>
            <div className="mt-4">
              <InstitutionRates rates={institution.current_rates} institutionName={institution.display_name} />
            </div>
          </section>

          <section aria-labelledby="branches">
            <h2 id="branches" className="text-xl font-semibold text-navy">
              Branches <span className="text-base font-normal text-cool-grey">({institution.branches.length})</span>
            </h2>
            <div className="mt-4">
              <BranchList branches={institution.branches} />
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <Facts title="Registration" items={facts} />
          {contact.length > 0 && <Facts title="Contact" items={contact} />}
          {institution.supported_currencies.length > 0 && (
            <div className="rounded-xl border border-border bg-white p-5">
              <h2 className="font-semibold text-navy">Currencies</h2>
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {institution.supported_currencies.map((code) => (
                  <li key={code} className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-ink">
                    {code}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-xs leading-relaxed text-cool-grey">
            Information supplied by the institution and reviewed by Days Rate. Verification is not an endorsement. Any
            transaction is between you and {institution.display_name}.
          </p>
        </aside>
      </div>
    </>
  );
}

function Facts({ title, items }: { title: string; items: [string, React.ReactNode][] }) {
  return (
    <div className="rounded-xl border border-border bg-white p-5">
      <h2 className="font-semibold text-navy">{title}</h2>
      <dl className="mt-3 space-y-3 text-sm">
        {items.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-cool-grey">{label}</dt>
            <dd className="mt-0.5 text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
