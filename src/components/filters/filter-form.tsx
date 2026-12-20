"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef, useTransition } from "react";

import { NativeSelect } from "@/components/calculator/native-select";
import { Button } from "@/components/ui/button";

/** A plain GET form that works without JavaScript; with it, choosing from a list applies at once. */
export function FilterForm({ label, className, submit = "Search", children }: { label: string; className?: string; submit?: string; children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const ref = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();

  const apply = () => {
    if (!ref.current?.reportValidity()) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(ref.current)) {
      const v = String(value).trim();
      if (v) params.set(key, v);
    }
    const qs = params.toString();
    start(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };

  return (
    <form
      ref={ref}
      method="get"
      role="search"
      aria-label={label}
      aria-busy={pending}
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
      onChange={(e) => {
        if ((e.target as HTMLElement).tagName === "SELECT") apply();
      }}
      className={className}
    >
      {children}
      <Button type="submit" size="lg" className="h-12">
        {submit}
      </Button>
    </form>
  );
}

export function FilterSelect({ id, label, value, children }: { id: string; label: string; value: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      {/* key: reset the uncontrolled select when the URL changes. */}
      <NativeSelect key={value} id={id} name={id} defaultValue={value}>
        {children}
      </NativeSelect>
    </div>
  );
}
