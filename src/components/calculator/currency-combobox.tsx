"use client";

import { useState } from "react";
import { ChevronsUpDown } from "lucide-react";

import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import type { Currency } from "@/lib/api/types";
import { cn } from "@/lib/utils";

type Props = {
  id: string;
  label: string;
  value: string;
  currencies: Currency[];
  onChange: (code: string) => void;
  invalid?: boolean;
  describedBy?: string;
  /** "addon" sits flush against an amount box and shows the code only. */
  variant?: "field" | "addon";
};

export function CurrencyCombobox({ id, label, value, currencies, onChange, invalid, describedBy, variant = "field" }: Props) {
  const addon = variant === "addon";
  const [open, setOpen] = useState(false);
  const selected = currencies.find((c) => c.code === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        id={id}
        aria-label={`${label}: ${selected ? `${selected.code} ${selected.name}` : "not selected"}`}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        className={cn(
          addon
            ? "flex h-full shrink-0 items-center gap-2 border-l border-input bg-[#f7f9fc] px-4 text-[15px] outline-none hover:bg-pale-blue focus-visible:bg-pale-blue"
            : "flex h-12 w-full items-center justify-between gap-2 rounded-lg border border-input bg-white px-3 text-left text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
          invalid && (addon ? "text-destructive" : "border-destructive"),
        )}
      >
        <span className="flex min-w-0 items-baseline gap-2">
          <span className="font-semibold text-navy">{selected?.code ?? "Select"}</span>
          {selected && !addon && <span className="truncate text-sm text-cool-grey">{selected.name}</span>}
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-cool-grey" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align={addon ? "end" : "start"}>
        <Command
          filter={(itemValue, search) => (itemValue.toLowerCase().includes(search.toLowerCase()) ? 1 : 0)}
        >
          <CommandInput placeholder="Search currency or code" aria-label={`Search ${label.toLowerCase()}`} />
          <CommandList>
            <CommandEmpty>No currency found.</CommandEmpty>
            {currencies.map((currency) => (
              <CommandItem
                key={currency.code}
                value={`${currency.code} ${currency.name}`}
                data-checked={currency.code === value}
                onSelect={() => {
                  onChange(currency.code);
                  setOpen(false);
                }}
              >
                <span className="w-10 font-semibold text-navy">{currency.code}</span>
                <span className="truncate text-cool-grey">{currency.name}</span>
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
