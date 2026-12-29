"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Field, FormError, inputClass } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { portal, PortalError, rows, type Page } from "@/lib/portal/api";
import { BRANCH_SERVICES, type Branch } from "@/lib/portal/types";
import { Card, Notice, Pill } from "./parts";
import { useCountries } from "./use-portal";

const tone = (s: Branch["status"]) => (s === "VERIFIED" ? "good" : s === "REJECTED" || s === "SUSPENDED" || s === "INACTIVE" ? "bad" : "info");
const label = (s: string) => s.toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

export function Branches({ id }: { id: number }) {
  const qc = useQueryClient();
  const countries = useCountries();
  const branches = useQuery({ queryKey: ["branches", id], queryFn: async () => rows(await portal<Page<Branch>>("GET", `institutions/${id}/branches`)) });
  const blank = { name: "", code: "", address_line1: "", city: "", state_region: "", country: "", phone: "", email: "" };
  const [v, setV] = useState(blank);
  const [services, setServices] = useState<string[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Enter a branch name";
    if (!v.address_line1.trim()) errs.address_line1 = "Enter the street address";
    if (!v.city.trim()) errs.city = "Enter the city";
    if (!v.country) errs.country = "Choose a country";
    setErrors(errs);
    setGeneral(null);
    if (Object.keys(errs).length) return;
    setPending(true);
    try {
      await portal("POST", `institutions/${id}/branches`, { ...v, name: v.name.trim(), country: Number(v.country), available_services: services });
      await qc.invalidateQueries({ queryKey: ["branches", id] });
      setV(blank);
      setServices([]);
    } catch (err) {
      if (err instanceof PortalError) {
        const mapped: Record<string, string> = {};
        for (const k of Object.keys(blank)) {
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
    <div className="space-y-6">
      <Card title="Your branches" description="Each branch is checked by Days Rate compliance. Only verified branches can publish rates.">
        {branches.isPending && <p className="text-sm text-cool-grey">Loading…</p>}
        {branches.error && <Notice tone="bad">{branches.error.message}</Notice>}
        {branches.data && branches.data.length === 0 && <p className="text-sm text-cool-grey">You haven&apos;t added a branch yet.</p>}
        <ul className="divide-y divide-border">
          {branches.data?.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <span>
                <span className="font-medium text-ink">{b.name}</span>
                <span className="text-cool-grey"> · {[b.address_line1, b.city].filter(Boolean).join(", ")}</span>
              </span>
              <span className="flex gap-2">
                {!b.is_active && <Pill tone="warn">Closed</Pill>}
                <Pill tone={tone(b.status)}>{label(b.status)}</Pill>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Add a branch">
        <form noValidate aria-label="Add a branch" onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label="Branch name" error={errors.name}>
              <Input id="name" className={inputClass} aria-invalid={!!errors.name} value={v.name} onChange={set("name")} />
            </Field>
            <Field id="code" label="Your internal code" hint="Optional" error={errors.code}>
              <Input id="code" className={inputClass} value={v.code} onChange={set("code")} />
            </Field>
            <Field id="address_line1" label="Street address" error={errors.address_line1}>
              <Input id="address_line1" className={inputClass} aria-invalid={!!errors.address_line1} value={v.address_line1} onChange={set("address_line1")} />
            </Field>
            <Field id="city" label="City" error={errors.city}>
              <Input id="city" className={inputClass} aria-invalid={!!errors.city} value={v.city} onChange={set("city")} />
            </Field>
            <Field id="state_region" label="State or region" error={errors.state_region}>
              <Input id="state_region" className={inputClass} value={v.state_region} onChange={set("state_region")} />
            </Field>
            <Field id="branch_country" label="Country" error={errors.country}>
              <NativeSelect id="branch_country" value={v.country} onChange={set("country")} aria-invalid={!!errors.country}>
                <option value="">Choose a country</option>
                {(countries.data ?? []).filter((c) => c.id !== undefined).map((c) => <option key={c.iso_code} value={c.id}>{c.name}</option>)}
              </NativeSelect>
            </Field>
            <Field id="phone" label="Phone" error={errors.phone}>
              <Input id="phone" type="tel" className={inputClass} value={v.phone} onChange={set("phone")} />
            </Field>
            <Field id="email" label="Email" error={errors.email}>
              <Input id="email" type="email" className={inputClass} value={v.email} onChange={set("email")} />
            </Field>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-ink">Services offered</legend>
            <div className="flex flex-wrap gap-2">
              {Object.entries(BRANCH_SERVICES).map(([value, l]) => (
                <label key={value} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm">
                  <input type="checkbox" checked={services.includes(value)} onChange={() => setServices((s) => (s.includes(value) ? s.filter((x) => x !== value) : [...s, value]))} />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
          {general && <FormError>{general}</FormError>}
          <Button type="submit" size="lg" disabled={pending}>
            {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
            Add branch
          </Button>
        </form>
      </Card>
    </div>
  );
}
