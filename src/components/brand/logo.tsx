import { cn } from "@/lib/utils";

/**
 * PLACEHOLDER wordmark in the official palette. The only logo files found
 * (DaysRateFrontend theme) are red/script and off-brand; replace this with
 * the official asset when it is supplied.
 */
export function Logo({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}>
      <svg viewBox="0 0 32 32" aria-hidden="true" className="size-7 shrink-0">
        <rect width="32" height="32" rx="8" fill={inverted ? "#FFFFFF" : "#071B3A"} />
        <path d="M8 21 L13 15 L17 18 L24 10" fill="none" stroke="#00BCEB" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="10" r="2.5" fill="#F5B51B" />
      </svg>
      <span className={cn("text-lg", inverted ? "text-white" : "text-navy")}>
        Days<span className={inverted ? "text-gold" : "text-brand-blue"}>Rate</span>
      </span>
    </span>
  );
}
