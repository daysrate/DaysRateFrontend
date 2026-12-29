"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { Search, X } from "lucide-react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DirectoryFilters as Options } from "@/lib/api/types";
import { directoryHref } from "@/lib/directory-params";
import { cn } from "@/lib/utils";

export type DirectoryParams = { search: string; country: string; type: string; currency: string };

/**
 * A plain GET form, so filtering works before (or without) JavaScript.
 * With JavaScript, select changes apply immediately.
 */
export function DirectoryFilters({ options, current, total }: { options: Options; current: DirectoryParams; total?: number | null }) {
  const router = useRouter();
  const pathname = usePathname();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();

  const apply = () => {
    const form = formRef.current;
    if (!form) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      const v = String(value).trim();
      if (v) params.set(key, v);
    }
    const qs = params.toString();
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  const active = Object.values(current).some(Boolean);

  return (
    <div className="space-y-3">
    <form
      ref={formRef}
      method="get"
      role="search"
      aria-label="Filter institutions"
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      className="grid gap-3 rounded-xl border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto] lg:items-end"
    >
      <input type="hidden" name="type" value={current.type} />
      <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
        <label htmlFor="search" className="text-sm font-medium text-ink">
          Search by name
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-cool-grey" aria-hidden="true" />
          <Input key={current.search} id="search" name="search" type="search" defaultValue={current.search} maxLength={100} className="h-12 bg-white pl-9 text-base" />
        </div>
      </div>
      <FilterSelect id="country" label="Country" value={current.country} onChange={apply} empty="All countries">
        {options.countries.map((c) => (
          <option key={c.iso_code} value={c.iso_code}>
            {c.name}
          </option>
        ))}
      </FilterSelect>
      <FilterSelect id="currency" label="Currency" value={current.currency} onChange={apply} empty="All currencies">
        {options.currencies.map((code) => (
          <option key={code} value={code}>
            {code}
          </option>
        ))}
      </FilterSelect>
      <div className="flex gap-2">
        <Button type="submit" size="lg" className="h-12 flex-1 lg:flex-none">
          Search
        </Button>
        {active && (
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="h-12"
            onClick={() => {
              formRef.current?.reset();
              startTransition(() => router.push(pathname, { scroll: false }));
            }}
          >
            <X aria-hidden="true" />
            Clear
          </Button>
        )}
      </div>
    </form>
    {options.types.length > 1 && (
      <nav aria-label="Provider type" className="no-scrollbar flex gap-2 overflow-x-auto">
        {[{ value: "", label: total != null && !current.type ? `All ${total}` : "All" }, ...options.types].map((t) => (
          <Link
            key={t.value || "all"}
            href={directoryHref({ ...current, type: t.value })}
            scroll={false}
            aria-current={current.type === t.value ? "page" : undefined}
            className={cn(
              "whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-medium",
              current.type === t.value ? "border-navy bg-navy text-white" : "border-line bg-white text-ink hover:border-brand-blue",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>
    )}
    </div>
  );
}

function FilterSelect({
  id,
  label,
  value,
  empty,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  empty: string;
  onChange: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {/* key: reset the uncontrolled select when the URL changes. */}
      <NativeSelect key={value} id={id} name={id} defaultValue={value} onChange={onChange}>
        <option value="">{empty}</option>
        {children}
      </NativeSelect>
    </div>
  );
}
