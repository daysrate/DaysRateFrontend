import type { Metadata } from "next";

import { CalculatorUnavailable } from "@/components/calculator/calculator-unavailable";
import { FxCalculator } from "@/components/calculator/fx-calculator";
import { ComparisonResults } from "@/components/compare/comparison-results";
import { Disclaimer } from "@/components/layout/disclaimer";
import { defaultSearch, parseCompareSearch } from "@/lib/search-params";
import { loadCalculatorData } from "@/lib/server-data";

export const metadata: Metadata = {
  title: "Compare exchange rates",
  description: "Compare exchange rates, fees and net payouts from verified providers.",
  // Results are per-search snapshots, not indexable content.
  robots: { index: false, follow: true },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ComparePage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) params.set(key, first);
  }
  const search = params.size ? parseCompareSearch(params) : null;
  const calculator = await loadCalculatorData();

  return (
    <div className="bg-surface">
      <div className="bg-navy">
        <section aria-label="Modify search" className="container-page py-5">
          <div className="rounded-xl bg-white p-4 sm:p-5">
            {calculator.currencies ? (
              <FxCalculator
                key={JSON.stringify(search)}
                currencies={calculator.currencies}
                pairs={calculator.pairs}
                countries={calculator.countries}
                initial={search ?? defaultSearch()}
                layout="bar"
                submitLabel={search ? "Update comparison" : "Compare rates"}
              />
            ) : (
              <CalculatorUnavailable />
            )}
          </div>
        </section>
      </div>
      <div className="container-page space-y-6 py-8">
        {search ? (
          <ComparisonResults search={search} />
        ) : (
          <p className="rounded-xl border border-line bg-white p-8 text-center text-cool-grey">
            Enter an amount and two currencies above to compare providers.
          </p>
        )}

        <Disclaimer compact />
      </div>
    </div>
  );
}
