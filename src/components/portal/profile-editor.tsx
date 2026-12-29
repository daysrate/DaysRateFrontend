"use client";

import { InstitutionForm } from "./institution-form";
import { Notice } from "./parts";
import { useInstitution } from "./use-portal";

export function ProfileEditor({ id }: { id: number }) {
  const { data, isPending, error } = useInstitution(id);
  if (isPending) return <p className="text-sm text-cool-grey">Loading…</p>;
  if (error) return <Notice tone="bad">{error.message}</Notice>;
  return (
    <div className="space-y-4">
      {data.status === "SUSPENDED" && <Notice tone="bad">A suspended institution&apos;s profile can&apos;t be edited.</Notice>}
      {data.status === "VERIFIED" && <Notice>Your institution is verified. Material changes may be reviewed again by compliance.</Notice>}
      <InstitutionForm key={`${data.id}-${data.legal_name}`} institution={data} />
    </div>
  );
}
