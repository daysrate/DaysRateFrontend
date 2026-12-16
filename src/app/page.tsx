import { BadgeCheck, ShieldCheck } from "lucide-react";

import { CalculatorUnavailable } from "@/components/calculator/calculator-unavailable";
import { FxCalculator } from "@/components/calculator/fx-calculator";
import { HowItWorks } from "@/components/home/how-it-works";
import { MarketTicker } from "@/components/home/market-ticker";
import { TrustSection } from "@/components/home/trust-section";
import { defaultSearch } from "@/lib/search-params";
import { loadCalculatorData, loadTicker } from "@/lib/server-data";

// Ticker data is fetched with a 60 s revalidation window; every item shows
// its own timestamp so the cache can never make a rate look newer than it is.
export const revalidate = 60;

export default async function HomePage() {
  const [calculator, ticker] = await Promise.all([loadCalculatorData(), loadTicker()]);

  return (
    <>
      <section className="bg-navy text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-20">
          <div className="space-y-6">
            <h1 className="text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Compare exchange rates.
              <br />
              <span className="text-gold">Know before you trade.</span>
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-white/80">
              Find competitive foreign exchange rates from verified financial institutions. Compare fees, exchange rates and
              expected payouts before choosing where to exchange.
            </p>
            <ul className="space-y-2 text-sm text-white/85">
              <li className="flex items-center gap-2">
                <BadgeCheck className="size-4 text-cyan" aria-hidden="true" />
                Ranked by what actually arrives, after fees
              </li>
              <li className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-cyan" aria-hidden="true" />
                Days Rate never holds or moves your money
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-white p-5 text-ink shadow-xl sm:p-6">
            <h2 className="mb-4 text-lg font-semibold text-navy">Compare providers</h2>
            {calculator.currencies ? (
              <FxCalculator
                currencies={calculator.currencies}
                pairs={calculator.pairs}
                countries={calculator.countries}
                initial={defaultSearch()}
              />
            ) : (
              <CalculatorUnavailable />
            )}
          </div>
        </div>
      </section>

      <MarketTicker items={ticker} />
      <HowItWorks />
      <TrustSection />
    </>
  );
}
