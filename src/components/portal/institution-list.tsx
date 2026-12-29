"use client";

import Link from "next/link";
import { Building2, Plus } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { INSTITUTION_TYPES } from "@/lib/portal/types";
import { Card, Notice, StatusPill } from "./parts";
import { useMyInstitutions } from "./use-portal";

export function InstitutionList() {
  const { data, isPending, error } = useMyInstitutions();
  if (isPending) return <p className="text-sm text-cool-grey">Loading your institutions…</p>;
  if (error) return <Notice tone="bad">{error.message}</Notice>;
  if (!data.length) {
    return (
      <Card>
        <div className="flex flex-col items-start gap-3">
          <Building2 className="size-8 text-brand-blue" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-navy">You haven&apos;t registered an institution yet</h2>
          <p className="max-w-xl text-sm text-cool-grey">
            Register your bank, bureau de change or remittance business. After our compliance team verifies it, your rates can appear in
            comparisons. Days Rate never handles your customers&apos; money: customers complete transactions with you directly.
          </p>
          <Link href="/portal/register" className={buttonVariants({ size: "lg" })}>
            Register an institution
          </Link>
        </div>
      </Card>
    );
  }
  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {data.map((i) => (
          <li key={i.id}>
            <Link href={`/portal/${i.id}`} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white p-5 hover:border-brand-blue">
              <div>
                <p className="font-semibold text-navy">{i.trading_name || i.legal_name}</p>
                <p className="text-sm text-cool-grey">{INSTITUTION_TYPES[i.institution_type] ?? i.institution_type}</p>
              </div>
              <StatusPill status={i.status} />
            </Link>
          </li>
        ))}
      </ul>
      <Link href="/portal/register" className={buttonVariants({ variant: "outline", size: "lg" })}>
        <Plus aria-hidden="true" /> Register another institution
      </Link>
    </div>
  );
}
