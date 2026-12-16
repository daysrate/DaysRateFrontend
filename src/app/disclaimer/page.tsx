import type { Metadata } from "next";
import Link from "next/link";

import { ContentPage } from "@/components/content/content-page";
import { DISCLAIMER, RATE_CAVEATS } from "@/components/layout/disclaimer";

export const metadata: Metadata = {
  title: "Disclaimer",
  description: "What Days Rate is and isn't, and how to read the rates and quotations shown on the site.",
};

const TOC: [string, string][] = [
  ["platform", "About the platform"],
  ["rates", "Rates and quotations"],
  ["providers", "Providers"],
  ["no-advice", "No financial advice"],
  ["links", "Links to other sites"],
];

export default function DisclaimerPage() {
  return (
    <ContentPage title="Disclaimer" draft toc={TOC}>
      <h2 id="platform">About the platform</h2>
      <p>{DISCLAIMER}</p>

      <h2 id="rates">Rates and quotations</h2>
      <ul>
        {RATE_CAVEATS.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <p>
        Payouts shown on Days Rate are calculated from the rate and fees each provider publishes, for the amount you enter.
        They are estimates. The provider confirms the final rate, fees and amount before you commit to a transaction.
      </p>
      <p>
        An <strong>indicative</strong> rate shows the level a provider or market feed is quoting and may not be available to
        you. An <strong>executable</strong> quotation is one the provider says it will honour within its validity period,
        subject to its own terms and checks.
      </p>

      <h2 id="providers">Providers</h2>
      <p>
        Transactions are agreements between you and the provider you choose. Days Rate is not a party to them and is not
        responsible for a provider&apos;s services, delays, decisions or errors. A Verified badge means our compliance team has
        reviewed the institution&apos;s credentials; it is not an endorsement or a guarantee.
      </p>
      <p>
        Clicking through to a provider does not complete a transaction. Nothing has been exchanged or sent until the provider
        confirms it.
      </p>

      <h2 id="no-advice">No financial advice</h2>
      <p>
        Information on Days Rate is general and for comparison only. It is not financial, investment, tax or legal advice, and
        it does not take your circumstances into account.
      </p>

      <h2 id="links">Links to other sites</h2>
      <p>
        Provider pages and other external sites are run by third parties with their own terms and privacy policies. Please
        read them before you transact. See also our <Link href="/terms">Terms of Use</Link> and{" "}
        <Link href="/privacy-policy">Privacy Policy</Link>.
      </p>
    </ContentPage>
  );
}
