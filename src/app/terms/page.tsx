import type { Metadata } from "next";
import Link from "next/link";

import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Terms of Use",
  description: "The terms that apply when you use the Days Rate comparison website.",
};

const TOC: [string, string][] = [
  ["service", "The service"],
  ["information", "Rates and information"],
  ["providers", "Providers and transactions"],
  ["use", "Using the website"],
  ["liability", "Liability"],
  ["changes", "Changes"],
  ["contact", "Contact"],
];

// Governing law, jurisdiction and the company's registered details are
// deliberately left out until counsel supplies them.
export default function TermsPage() {
  return (
    <ContentPage title="Terms of Use" intro="These terms apply when you use the Days Rate website." draft toc={TOC}>
      <h2 id="service">The service</h2>
      <p>
        Days Rate Inc. operates a foreign exchange comparison and financial information platform. We show rates, fees and
        estimated payouts from financial institutions and other authorised providers so you can compare them.
      </p>
      <p>
        Days Rate does not accept, hold, transfer, escrow or settle customer funds, and does not carry out currency exchanges or
        payments.
      </p>

      <h2 id="information">Rates and information</h2>
      <ul>
        <li>
          Rates and fees are supplied by providers or sourced from reference feeds. We work to keep them accurate and current,
          but we cannot guarantee that every figure is correct or still available.
        </li>
        <li>Estimated payouts are calculated for comparison and are not offers. The provider confirms the final terms.</li>
        <li>
          Each quotation shows when it was last updated and when it expires. We don&apos;t show expired quotations as current.
        </li>
        <li>Nothing on the website is financial, investment, tax or legal advice.</li>
      </ul>

      <h2 id="providers">Providers and transactions</h2>
      <p>
        When you choose a provider you are taken to that provider&apos;s website or directed to its branch. Any transaction is
        between you and the provider, under the provider&apos;s terms. The provider is responsible for processing your payment,
        carrying out identity and compliance checks, and delivering the funds.
      </p>
      <p>Following a link to a provider does not mean a transaction has been made.</p>

      <h2 id="use">Using the website</h2>
      <p>Please don&apos;t:</p>
      <ul>
        <li>use automated tools to scrape rates or send large volumes of requests;</li>
        <li>try to interfere with the website, its security or the systems behind it;</li>
        <li>use the website for anything unlawful, or to mislead others about rates or providers.</li>
      </ul>
      <p>We may limit or block access that puts the service or other users at risk.</p>

      <h2 id="liability">Liability</h2>
      <p>
        To the extent the law allows, Days Rate is not liable for losses arising from decisions you make based on information
        on the website, or from any provider&apos;s services. Nothing in these terms limits liability that cannot be limited by
        law.
      </p>

      <h2 id="changes">Changes</h2>
      <p>We may update these terms. The version on this page is the one that applies when you use the website.</p>

      <h2 id="contact">Contact</h2>
      <p>
        Questions about these terms? <Link href="/contact">Contact us</Link>. See also our{" "}
        <Link href="/privacy-policy">Privacy Policy</Link> and <Link href="/disclaimer">Disclaimer</Link>.
      </p>
    </ContentPage>
  );
}
