// Wording from the Days Rate Inc. Corporate Strategy & Governance Blueprint
// (section 5, "Mandatory Statutory Platform Disclosure") — subject to review by qualified counsel.
export const DISCLAIMER =
  "Days Rate Inc. (daysrate.com) is a digital technology platform and foreign exchange meta-comparison engine. Days Rate Inc. is not a bank, currency broker, or money transmitter, and does not accept, hold, custody, or transmit customer funds. All exchange rates, quotes, and market feeds displayed are aggregated from certified, independently licensed financial institutions and authorized foreign exchange operators. Any transaction initiated by a user is contracted, cleared, and settled directly by and between the user and the chosen licensed institution, subject to the licensed institution's statutory Know Your Customer (KYC), Anti-Money Laundering (AML), and customer terms.";

export const RATE_CAVEATS = [
  "Rates change and may differ by the time you reach the provider.",
  "Fees vary by provider, amount and delivery method.",
  "Quotations have validity periods; an expired quotation is not shown as current.",
  "An indicative rate is not necessarily an executable offer. Provider terms apply.",
];

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  if (compact) {
    return (
      <p className="text-xs leading-relaxed text-cool-grey">
        Days Rate compares rates and never handles your money. The provider you choose completes the
        transaction, including any identity checks. Indicative rates are not guaranteed offers.
      </p>
    );
  }
  return (
    <div className="space-y-3 text-xs leading-relaxed text-white/70">
      <p>{DISCLAIMER}</p>
      <ul className="list-disc space-y-1 pl-4">
        {RATE_CAVEATS.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
    </div>
  );
}
