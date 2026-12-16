// Phase 4 §16 suggested wording — subject to review by qualified counsel.
export const DISCLAIMER =
  "Days Rate Inc. is a foreign exchange comparison and financial information platform. Days Rate does not accept, custody, transfer or settle customer funds. Rates and quotations are provided by or sourced from financial institutions and authorised providers. All currency transactions, payment processing and applicable customer verification are conducted by the selected provider.";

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
