"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Check, Loader2, Plus } from "lucide-react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Field, FormError, inputClass } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { portal, PortalError, rows, type Page } from "@/lib/portal/api";
import { formatDate } from "@/lib/format";
import { CREDENTIAL_TYPES, DOCUMENT_TYPES, STATUS_INFO, type Branch, type Credential, type InstitutionDocument } from "@/lib/portal/types";
import { cn } from "@/lib/utils";
import { Card, Notice, Pill } from "./parts";
import { useCountries, useInstitution, useVerification } from "./use-portal";

const MAX_BYTES = 10 * 1024 * 1024;
const SUBMITTABLE = ["DRAFT", "PENDING_SUBMISSION", "ADDITIONAL_INFORMATION_REQUIRED", "REJECTED", "EXPIRED"];
const docTone = (s: string) => (s === "APPROVED" ? "good" : s === "REJECTED" || s === "EXPIRED" ? "bad" : s === "RESUBMISSION_REQUIRED" ? "warn" : "info");
const label = (s: string) => s.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** The documents compliance usually asks for first. */
export const SUGGESTED_DOCUMENTS = ["LICENCE", "CERTIFICATE_OF_INCORPORATION", "PROOF_OF_ADDRESS"] as const;

const sizeLabel = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export function Verification({ id }: { id: number }) {
  const qc = useQueryClient();
  const inst = useInstitution(id);
  const status = useVerification(id);
  const docs = useQuery({ queryKey: ["documents", id], queryFn: async () => rows(await portal<Page<InstitutionDocument>>("GET", `institutions/${id}/documents`)) });
  const creds = useQuery({ queryKey: ["credentials", id], queryFn: async () => rows(await portal<Page<Credential>>("GET", `institutions/${id}/regulatory-credentials`)) });
  const branches = useQuery({ queryKey: ["branches", id], queryFn: async () => rows(await portal<Page<Branch>>("GET", `institutions/${id}/branches`)) });
  const [addingLicence, setAddingLicence] = useState(false);

  const submit = useMutation({
    mutationFn: () => portal("POST", `institutions/${id}/verification/submit`),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["institution", id] });
      await qc.invalidateQueries({ queryKey: ["verification", id] });
    },
  });

  const i = inst.data;
  const canSubmit = !!i && SUBMITTABLE.includes(i.status);
  const hasCreds = (creds.data?.length ?? 0) > 0;
  const hasDocs = (docs.data?.length ?? 0) > 0;
  const ready = hasDocs && hasCreds;
  const uploaded = new Set((docs.data ?? []).map((d) => d.document_type));
  const missing = SUGGESTED_DOCUMENTS.filter((t) => !uploaded.has(t));
  const submitted = !!i && !SUBMITTABLE.includes(i.status) && i.status !== "DRAFT";

  const steps = [
    { done: !!(i?.registration_number && i?.business_email && i?.registered_address), label: "Complete your company profile", href: `/portal/${id}/profile` },
    { done: hasCreds, label: "Add your regulatory licence or registration", href: "#licences" },
    { done: (branches.data?.length ?? 0) > 0, label: "Add your branches", href: `/portal/${id}/branches` },
    { done: hasDocs, label: "Upload supporting documents", href: "#documents" },
    { done: submitted, label: "Submit for verification", href: "#submit" },
  ];
  // Once submitted, compliance has it: there is no step left for the institution to be on.
  const here = submitted ? -1 : steps.findIndex((s) => !s.done);

  return (
    <div className="space-y-6">
      <Card
        title="Getting listed"
        description="Finish these steps and submit. Days Rate compliance reviews every submission before you're listed."
        action={i && <Pill tone={STATUS_INFO[i.status]?.tone ?? "neutral"}>{STATUS_INFO[i.status]?.label ?? i.status}</Pill>}
      >
        {status.data?.message_to_institution && (
          <div className="mb-4">
            <Notice tone="warn">Message from compliance: {status.data.message_to_institution}</Notice>
          </div>
        )}
        <ol className="space-y-2">
          {steps.map((s, n) => (
            <li
              key={s.label}
              className={cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm", n === here ? "bg-pale-blue" : "")}
              aria-current={n === here ? "step" : undefined}
            >
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                  s.done ? "bg-gain text-white" : n === here ? "bg-brand-blue text-white" : "bg-surface text-cool-grey ring-1 ring-line",
                )}
                aria-label={s.done ? "Done" : "To do"}
              >
                {s.done ? <Check className="size-3.5" aria-hidden="true" /> : n + 1}
              </span>
              <span className={cn("flex-1", s.done ? "text-ink" : "font-medium text-navy")}>{s.label}</span>
              {n === here && <span className="text-xs font-semibold text-brand-blue">You are here</span>}
              {s.done && !submitted && (
                <Link href={s.href} className="text-xs font-medium text-brand-blue hover:underline">
                  Edit
                </Link>
              )}
            </li>
          ))}
        </ol>
        {status.data?.submitted_at && <p className="mt-3 text-xs text-cool-grey">Last submitted {new Date(status.data.submitted_at).toLocaleString()}</p>}
      </Card>

      <section id="licences" className="scroll-mt-24">
        <Card
          title="Licences and registrations"
          description="The authorisations that let you trade foreign exchange. Compliance checks each one."
          action={
            hasCreds && !addingLicence ? (
              <Button variant="outline" size="sm" onClick={() => setAddingLicence(true)}>
                <Plus aria-hidden="true" />
                Add
              </Button>
            ) : null
          }
        >
          {hasCreds && (
            <div className="mb-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs uppercase text-cool-grey">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Licence</th>
                    <th className="pr-3 font-medium">Expires</th>
                    <th className="font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {creds.data!.map((c) => (
                    <tr key={c.id}>
                      <td className="py-2.5 pr-3">
                        <span className="font-medium text-ink">{CREDENTIAL_TYPES[c.credential_type] ?? c.credential_type}</span>
                        <span className="block text-xs text-cool-grey">
                          {c.issuing_authority} · {c.licence_number}
                        </span>
                      </td>
                      <td className="pr-3 text-cool-grey">{c.expiry_date ? formatDate(c.expiry_date) : "—"}</td>
                      <td>
                        <Pill tone={c.status === "VERIFIED" ? "good" : c.status === "PENDING_VERIFICATION" ? "info" : "bad"}>
                          {c.status === "PENDING_VERIFICATION" ? "Not reviewed" : label(c.status)}
                        </Pill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(!hasCreds || addingLicence) && <CredentialForm id={id} onDone={() => setAddingLicence(false)} />}
        </Card>
      </section>

      <section id="documents" className="scroll-mt-24">
        <Card
          title="Documents"
          description="PDF, PNG or JPG, up to 10 MB each. Only you and Days Rate compliance can see them."
          action={
            <span className="figures text-xs text-cool-grey">
              {SUGGESTED_DOCUMENTS.length - missing.length} of {SUGGESTED_DOCUMENTS.length} suggested
            </span>
          }
        >
          {hasDocs && (
            <ul className="mb-5 space-y-2">
              {docs.data!.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-line px-3 py-2.5 text-sm">
                  <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] font-bold uppercase text-cool-grey">
                    {d.original_filename.split(".").pop()?.slice(0, 4) ?? "file"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <a className="block truncate font-medium text-brand-blue hover:underline" href={`/api/portal/institutions/${id}/documents/${d.id}/download`}>
                      {d.original_filename}
                    </a>
                    <span className="text-xs text-cool-grey">
                      {DOCUMENT_TYPES[d.document_type] ?? d.document_type} · {sizeLabel(d.size_bytes)}
                    </span>
                  </span>
                  <Pill tone={docTone(d.status)}>{label(d.status)}</Pill>
                </li>
              ))}
            </ul>
          )}
          <DocumentForm id={id} suggest={missing[0]} />
          {missing.length > 0 && (
            <p className="mt-3 text-xs text-cool-grey">Still suggested: {missing.map((t) => DOCUMENT_TYPES[t].toLowerCase()).join(", ")}.</p>
          )}
        </Card>
      </section>

      <section id="submit" className="scroll-mt-24 space-y-2">
        {canSubmit && !ready && <Notice>Add at least one licence or registration and one document before you submit.</Notice>}
        {canSubmit && ready && missing.length > 0 && (
          <Notice>You can submit now. Compliance may ask for the suggested documents if they&apos;re missing.</Notice>
        )}
        {submit.error && <FormError>{submit.error.message}</FormError>}
        {canSubmit && (
          <Button size="lg" disabled={!ready || submit.isPending} onClick={() => submit.mutate()}>
            {submit.isPending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Submit for verification
          </Button>
        )}
        {i && !canSubmit && <p className="text-sm text-ink">{STATUS_INFO[i.status]?.help}</p>}
        <p className="text-xs text-cool-grey">Only an owner of the institution can submit it.</p>
      </section>
    </div>
  );
}

function CredentialForm({ id, onDone }: { id: number; onDone?: () => void }) {
  const qc = useQueryClient();
  const countries = useCountries();
  const [v, setV] = useState({ credential_type: "CENTRAL_BANK_AUTHORISATION", issuing_authority: "", issuing_country: "", licence_number: "", licence_category: "", expiry_date: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.issuing_authority.trim()) errs.issuing_authority = "Enter who issued it";
    if (!v.issuing_country) errs.issuing_country = "Choose the issuing country";
    if (!v.licence_number.trim()) errs.licence_number = "Enter the licence or registration number";
    setErrors(errs);
    setGeneral(null);
    if (Object.keys(errs).length) return;
    setPending(true);
    try {
      await portal("POST", `institutions/${id}/regulatory-credentials`, {
        credential_type: v.credential_type, issuing_authority: v.issuing_authority.trim(), issuing_country: Number(v.issuing_country),
        licence_number: v.licence_number.trim(), licence_category: v.licence_category.trim(), expiry_date: v.expiry_date || null,
      });
      await qc.invalidateQueries({ queryKey: ["credentials", id] });
      setV({ ...v, issuing_authority: "", licence_number: "", licence_category: "", expiry_date: "" });
      onDone?.();
    } catch (err) {
      if (err instanceof PortalError) {
        const mapped: Record<string, string> = {};
        for (const k of Object.keys(v)) {
          const m = err.field(k);
          if (m) mapped[k] = m;
        }
        setErrors(mapped);
        if (!Object.keys(mapped).length) setGeneral(err.message);
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate aria-label="Add a licence or registration" onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="credential_type" label="Type">
          <NativeSelect id="credential_type" value={v.credential_type} onChange={set("credential_type")}>
            {Object.entries(CREDENTIAL_TYPES).map(([value, l]) => <option key={value} value={value}>{l}</option>)}
          </NativeSelect>
        </Field>
        <Field id="issuing_authority" label="Issued by" error={errors.issuing_authority}>
          <Input id="issuing_authority" className={inputClass} aria-invalid={!!errors.issuing_authority} value={v.issuing_authority} onChange={set("issuing_authority")} />
        </Field>
        <Field id="issuing_country" label="Issuing country" error={errors.issuing_country}>
          <NativeSelect id="issuing_country" value={v.issuing_country} onChange={set("issuing_country")} aria-invalid={!!errors.issuing_country}>
            <option value="">Choose a country</option>
            {(countries.data ?? []).filter((c) => c.id !== undefined).map((c) => <option key={c.iso_code} value={c.id}>{c.name}</option>)}
          </NativeSelect>
        </Field>
        <Field id="licence_number" label="Licence or registration number" error={errors.licence_number}>
          <Input id="licence_number" className={inputClass} aria-invalid={!!errors.licence_number} value={v.licence_number} onChange={set("licence_number")} />
        </Field>
        <Field id="licence_category" label="Category" hint="Optional" error={errors.licence_category}>
          <Input id="licence_category" className={inputClass} value={v.licence_category} onChange={set("licence_category")} />
        </Field>
        <Field id="expiry_date" label="Expiry date" hint="Optional" error={errors.expiry_date}>
          <Input id="expiry_date" type="date" className={inputClass} value={v.expiry_date} onChange={set("expiry_date")} />
        </Field>
      </div>
      {general && <FormError>{general}</FormError>}
      <Button type="submit" variant="outline" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Add licence
      </Button>
    </form>
  );
}

function DocumentForm({ id, suggest }: { id: number; suggest?: string }) {
  const qc = useQueryClient();
  const [type, setType] = useState(suggest ?? "LICENCE");
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [expires, setExpires] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [key, setKey] = useState(0);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!file) return setError("Choose a file to upload.");
    if (!/\.(pdf|png|jpe?g)$/i.test(file.name)) return setError("Upload a PDF, PNG or JPG file.");
    if (file.size > MAX_BYTES) return setError("That file is larger than 10 MB.");
    const form = new FormData();
    form.set("document_type", type);
    form.set("file", file);
    if (expires) form.set("expires_on", expires);
    setPending(true);
    try {
      await portal("POST", `institutions/${id}/documents`, form);
      await qc.invalidateQueries({ queryKey: ["documents", id] });
      setFile(null);
      setExpires("");
      setKey((k) => k + 1);
    } catch (err) {
      setError(err instanceof PortalError ? (err.field("file") ?? err.message) : "Upload failed. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form noValidate aria-label="Upload a document" onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="document_type" label="Document type">
          <NativeSelect id="document_type" value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(DOCUMENT_TYPES).map(([value, l]) => <option key={value} value={value}>{l}</option>)}
          </NativeSelect>
        </Field>
        <Field id="expires_on" label="Expiry date" hint="Optional">
          <Input id="expires_on" type="date" className={inputClass} value={expires} onChange={(e) => setExpires(e.target.value)} />
        </Field>
      </div>
      <Field id="document_file" label="File">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) setFile(dropped);
          }}
          className={cn("rounded-lg border-2 border-dashed px-4 py-5 text-center text-sm", drag ? "border-brand-blue bg-pale-blue" : "border-line bg-surface")}
        >
          <p className="text-ink">
            {file ? (
              <>
                <strong>{file.name}</strong> · {sizeLabel(file.size)}
              </>
            ) : (
              "Drop a file here, or choose one"
            )}
          </p>
          <Input
            key={key}
            id="document_file"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg"
            className="mx-auto mt-3 h-auto max-w-xs bg-white px-3 py-2 text-sm"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <p className="mt-2 text-xs text-cool-grey">PDF, PNG or JPG, up to 10 MB</p>
        </div>
      </Field>
      {error && <FormError>{error}</FormError>}
      <Button type="submit" variant="outline" size="lg" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Upload document
      </Button>
    </form>
  );
}
