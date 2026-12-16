import { AlertTriangle } from "lucide-react";

export function CalculatorUnavailable() {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-border bg-white p-5 text-ink">
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-gold-deep" aria-hidden="true" />
      <div>
        <p className="font-semibold text-navy">The calculator is temporarily unavailable</p>
        <p className="mt-1 text-sm text-cool-grey">We couldn&apos;t load the list of currencies. Please refresh the page in a moment.</p>
      </div>
    </div>
  );
}
