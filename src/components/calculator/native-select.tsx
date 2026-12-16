import { ChevronDown } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Native <select> for long or simple lists (countries, delivery method):
 * best-in-class keyboard, screen-reader and mobile behaviour for free.
 */
export function NativeSelect({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select
        className={cn(
          "h-12 w-full appearance-none rounded-lg border border-input bg-white pl-3 pr-9 text-base text-ink outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-cool-grey" aria-hidden="true" />
    </div>
  );
}
