"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Field, FormError, inputClass } from "@/components/auth/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { portal, PortalError } from "@/lib/portal/api";
import { INSTITUTION_TYPES, type Institution } from "@/lib/portal/types";
import { Notice, slugify } from "./parts";
import { useCountries, useCurrencies } from "./use-portal";

type Values = {
  legal_name: string; trading_name: string; institution_type: string; country: string; registration_number: string;
  year_established: string; business_email: string; business_phone: string; registered_address: string; website_url: string;
  regulator: string; licence_number: string; description: string; supported_currencies: string[];
};

const blank: Values = {
  legal_name: "", trading_name: "", institution_type: "BUREAU_DE_CHANGE", country: "", registration_number: "", year_established: "",
  business_email: "", business_phone: "", registered_address: "", website_url: "", regulator: "", licence_number: "", description: "", supported_currencies: [],
};

const fromInstitution = (i: Institution): Values => ({
  legal_name: i.legal_name, trading_name: i.trading_name, institution_type: i.institution_type, country: String(i.country),
  registration_number: i.registration_number, year_established: i.year_established ? String(i.year_established) : "", business_email: i.business_email,
  business_phone: i.business_phone, registered_address: i.registered_address, website_url: i.website_url, regulator: i.regulator,
  licence_number: i.licence_number, description: i.description, supported_currencies: i.supported_currencies,
});

/** Registers a new institution, or edits an existing one's profile. */
export function InstitutionForm({ institution }: { institution?: Institution }) {
  const router = useRouter();
  const qc = useQueryClient();
  const countries = useCountries();
  const currencies = useCurrencies();
  const [v, setV] = useState<Values>(institution ? fromInstitution(institution) : blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);
  const set = (k: keyof Values) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    setGeneral(null);
    const errs: Record<string, string> = {};
    if (!v.legal_name.trim()) errs.legal_name = "Enter the registered company name";
    if (!v.country) errs.country = "Choose the country you're registered in";
    if (v.business_email && !/^\S+@\S+\.\S+$/.test(v.business_email)) errs.business_email = "Enter a valid email address";
    if (v.website_url && !/^https?:\/\/\S+$/.test(v.website_url)) errs.website_url = "Start with https://";
    if (v.year_established && !/^(1[89]|20)\d{2}$/.test(v.year_established)) errs.year_established = "Enter a four-digit year";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    const body: Record<string, unknown> = {
      legal_name: v.legal_name.trim(), trading_name: v.trading_name.trim(), institution_type: v.institution_type, country: Number(v.country),
      registration_number: v.registration_number.trim(), business_email: v.business_email.trim(), business_phone: v.business_phone.trim(),
      registered_address: v.registered_address.trim(), website_url: v.website_url.trim(), regulator: v.regulator.trim(),
      licence_number: v.licence_number.trim(), description: v.description.trim(), supported_currencies: v.supported_currencies,
      year_established: v.year_established ? Number(v.year_established) : null,
    };
    if (!institution) body.slug = `${slugify(v.trading_name || v.legal_name) || "institution"}-${Math.random().toString(36).slice(2, 6)}`;

    setPending(true);
    try {
      const result = institution
        ? await portal<Institution>("PATCH", `institutions/${institution.id}`, body)
        : await portal<Institution>("POST", "institutions", body);
      await qc.invalidateQueries({ queryKey: ["my-institutions"] });
      await qc.invalidateQueries({ queryKey: ["institution"] });
      if (institution) setSaved(true);
      else router.push(`/portal/${result.id}/verification`);
    } catch (err) {
      if (err instanceof PortalError) {
        const mapped: Record<string, string> = {};
        for (const k of Object.keys(blank)) {
          const m = err.field(k);
          if (m) mapped[k] = m;
        }
        setErrors(mapped);
        if (!Object.keys(mapped).length) setGeneral(err.message);
      } else setGeneral("Something went wrong. Please try again.");
    } finally {
      setPending(false);
    }
  }

  const toggleCurrency = (code: string) =>
    setV((s) => ({ ...s, supported_currencies: s.supported_currencies.includes(code) ? s.supported_currencies.filter((c) => c !== code) : [...s.supported_currencies, code] }));

  return (
    <form noValidate aria-label={institution ? "Institution profile" : "Register an institution"} onSubmit={onSubmit} className="space-y-5 rounded-xl border border-border bg-white p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field id="legal_name" label="Registered company name" error={errors.legal_name}>
          <Input id="legal_name" className={inputClass} aria-invalid={!!errors.legal_name} value={v.legal_name} onChange={set("legal_name")} />
        </Field>
        <Field id="trading_name" label="Trading name" hint="If different" error={errors.trading_name}>
          <Input id="trading_name" className={inputClass} value={v.trading_name} onChange={set("trading_name")} />
        </Field>
        <Field id="institution_type" label="Type of institution" error={errors.institution_type}>
          <NativeSelect id="institution_type" value={v.institution_type} onChange={set("institution_type")}>
            {Object.entries(INSTITUTION_TYPES).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="country" label="Country of registration" error={errors.country}>
          <NativeSelect id="country" value={v.country} onChange={set("country")} aria-invalid={!!errors.country}>
            <option value="">{countries.isPending ? "Loading…" : "Choose a country"}</option>
            {(countries.data ?? []).filter((c) => c.id !== undefined).map((c) => (
              <option key={c.iso_code} value={c.id}>{c.name}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field id="registration_number" label="Company registration number" error={errors.registration_number}>
          <Input id="registration_number" className={inputClass} value={v.registration_number} onChange={set("registration_number")} />
        </Field>
        <Field id="year_established" label="Year established" error={errors.year_established}>
          <Input id="year_established" inputMode="numeric" className={inputClass} aria-invalid={!!errors.year_established} value={v.year_established} onChange={set("year_established")} />
        </Field>
        <Field id="regulator" label="Regulator" hint="For example the central bank that licenses you" error={errors.regulator}>
          <Input id="regulator" className={inputClass} value={v.regulator} onChange={set("regulator")} />
        </Field>
        <Field id="licence_number" label="Licence number" error={errors.licence_number}>
          <Input id="licence_number" className={inputClass} value={v.licence_number} onChange={set("licence_number")} />
        </Field>
        <Field id="business_email" label="Business email" error={errors.business_email}>
          <Input id="business_email" type="email" className={inputClass} aria-invalid={!!errors.business_email} value={v.business_email} onChange={set("business_email")} />
        </Field>
        <Field id="business_phone" label="Business phone" error={errors.business_phone}>
          <Input id="business_phone" type="tel" className={inputClass} value={v.business_phone} onChange={set("business_phone")} />
        </Field>
      </div>
      <Field id="website_url" label="Website" hint="The page customers will be sent to. Must start with https://" error={errors.website_url}>
        <Input id="website_url" type="url" className={inputClass} aria-invalid={!!errors.website_url} value={v.website_url} onChange={set("website_url")} />
      </Field>
      <Field id="registered_address" label="Registered office address" error={errors.registered_address}>
        <Textarea id="registered_address" rows={3} className="bg-white px-3 text-base" value={v.registered_address} onChange={set("registered_address")} />
      </Field>
      <Field id="description" label="About your institution" hint="Shown on your public profile once verified" error={errors.description}>
        <Textarea id="description" rows={4} className="bg-white px-3 text-base" value={v.description} onChange={set("description")} />
      </Field>
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-ink">Currencies you support</legend>
        <div className="flex flex-wrap gap-2">
          {(currencies.data ?? []).filter((c) => c.is_active).map((c) => (
            <label key={c.code} className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-sm">
              <input type="checkbox" checked={v.supported_currencies.includes(c.code)} onChange={() => toggleCurrency(c.code)} />
              {c.code}
            </label>
          ))}
        </div>
        {errors.supported_currencies && <p role="alert" className="text-sm text-destructive">{errors.supported_currencies}</p>}
      </fieldset>
      {general && <FormError>{general}</FormError>}
      {saved && <Notice>Profile saved.</Notice>}
      <Button type="submit" size="lg" className="h-12" disabled={pending}>
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        {institution ? "Save profile" : "Register institution"}
      </Button>
    </form>
  );
}
