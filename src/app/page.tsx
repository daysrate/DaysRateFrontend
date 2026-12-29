import { Check, Lock, ShieldCheck } from "lucide-react";

import { CalculatorUnavailable } from "@/components/calculator/calculator-unavailable";
import { HomeCalculator } from "@/components/calculator/home-calculator";
import { HowItWorks } from "@/components/home/how-it-works";
import { RatesBoard } from "@/components/home/rates-board";
import { TrustSection } from "@/components/home/trust-section";
import { getMarketSummary } from "@/lib/api/endpoints";
import { loadBoardRows } from "@/lib/rates-board";
import { defaultSearch } from "@/lib/search-params";
import { loadCalculatorData } from "@/lib/server-data";

// Rates are fetched with a 60 s revalidation window; every figure shows its
// own timestamp so the cache can never make a rate look newer than it is.
// The ticker above the header is the @ticker slot of the root layout.
export const revalidate = 60;

async function loadRatesBoard() {
  const summary = await getMarketSummary({}).catch(() => null);
  // The landing page shows only pairs with published figures; /rates lists
  // every pair, including those still short of providers.
  const pairs = summary?.pairs.filter((p) => p.summary.period_average !== null).slice(0, 8).map((p) => p.pair) ?? [];
  if (!summary || pairs.length === 0) return null;
  const rows = await loadBoardRows(pairs);
  return { rows, minimumProviders: summary.minimum_providers, rateLabel: summary.rate_type.label };
}

const POINTS = [
  { icon: Check, text: "Ranked by net payout, after every fee" },
  { icon: ShieldCheck, text: "Licences checked before a provider is listed" },
  { icon: Lock, text: "Days Rate never holds or moves your money" },
];

export default async function HomePage() {
  const [calculator, board] = await Promise.all([loadCalculatorData(), loadRatesBoard()]);

  return (
    <>
      <section className="bg-navy text-white">
        <div className="container-page grid grid-cols-[minmax(0,1fr)] gap-10 py-10 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-14">
          <div>
            <h1 className="text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[56px]">
              See what actually arrives.
              <br />
              <span className="text-gold">Before you exchange.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/75">
              Compare rates and fees from verified banks, bureaux de change and remittance providers. Ranked by the amount your
              recipient gets, not the headline rate.
            </p>
            <ul className="mt-7 space-y-3 text-[15px] text-white/85">
              {POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3">
                  <Icon className="size-[18px] text-cyan" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-[16px] bg-white p-5 text-ink shadow-[0_24px_60px_rgba(0,0,0,0.35)] sm:p-7">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-[17px] font-semibold text-navy">Compare a transfer</h2>
              <span className="text-xs text-cool-grey">Free, no account needed</span>
            </div>
            {calculator.currencies ? (
              <HomeCalculator currencies={calculator.currencies} pairs={calculator.pairs} initial={defaultSearch()} />
            ) : (
              <CalculatorUnavailable />
            )}
            <p className="mt-3 text-center text-xs text-cool-grey">Indicative rates. The provider confirms the final rate before you pay.</p>
          </div>
        </div>
      </section>

      {board && <RatesBoard {...board} />}
      <div className={board ? undefined : "pt-14"}>
        <HowItWorks />
      </div>
      <TrustSection />
    </>
  );
}
