import type { Metadata } from "next";
import Link from "next/link";

import { ContentPage } from "@/components/content/content-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What information Days Rate collects, why, and what we share with the providers you choose.",
};

const TOC: [string, string][] = [
  ["summary", "Summary"],
  ["searches", "Comparison searches"],
  ["handoff", "Going to a provider"],
  ["contact", "Contact messages"],
  ["technical", "Technical information"],
  ["cookies", "Cookies and analytics"],
  ["financial", "Financial information"],
  ["retention", "How long we keep information"],
  ["rights", "Your choices and rights"],
  ["changes", "Changes to this policy"],
];

// Every statement here must match how the platform actually behaves. When a
// data flow changes (new analytics vendor, cookies, accounts on the website),
// update this page in the same change.
export default function PrivacyPolicyPage() {
  return (
    <ContentPage
      title="Privacy Policy"
      intro="Days Rate collects as little personal information as it can. This page explains what we collect, why, and what is passed to the providers you choose."
      draft
      toc={TOC}
    >
      <h2 id="summary">Summary</h2>
      <ul>
        <li>You can compare rates without an account and without giving us your name or contact details.</li>
        <li>We never ask for bank, card or identity details. Days Rate does not handle money.</li>
        <li>
          When you go to a provider, we pass them a click reference and the currency pair, not your amount or any personal
          details.
        </li>
        <li>The website does not currently set cookies or load third-party analytics or advertising scripts.</li>
      </ul>

      <h2 id="searches">Comparison searches</h2>
      <p>When you run a comparison we record the search so we can show and rank the results:</p>
      <ul>
        <li>the amount, the currencies, and any country or delivery method you selected;</li>
        <li>how you chose to sort the results, and the time of the search;</li>
        <li>which provider quotations were shown, and why any were left out;</li>
        <li>your account, if you were signed in.</li>
      </ul>
      <p>
        We also count how often each provider&apos;s quotations are shown and clicked. Providers can see these totals for their
        own quotations; they cannot see who searched.
      </p>

      <h2 id="handoff">Going to a provider</h2>
      <p>
        When you choose &ldquo;Go to provider&rdquo;, we record which quotation you chose, a randomly generated click reference,
        the time, whether you came from our website or app, any Days Rate campaign you arrived through, and whether you
        followed our link. We then send you to the provider&apos;s website. The link includes that click reference, the
        currency pair or campaign, a note that you came from Days Rate and, where we have an agreement with the provider,
        their referral code, so the provider can recognise the referral. It does not include your amount, name or contact
        details.
      </p>
      <p>
        If a request to go to a provider is refused (for example because the quotation has expired), we keep a short record
        of the reason with a code derived from your connection that changes every day, so we can spot misuse. It cannot be
        used to identify you or follow you across days.
      </p>
      <p>
        Anything you give the provider after that is handled under the provider&apos;s own privacy policy, which you should read
        before you transact.
      </p>

      <h2 id="contact">Contact messages</h2>
      <p>
        If you send us a message, we keep your name, email address, optional phone number, subject and message so we can reply.
        Please don&apos;t include bank, card or identity details in a message.
      </p>

      <h2 id="technical">Technical information</h2>
      <p>
        To protect the service from abuse, we use your IP address to limit how many searches, provider clicks and messages can
        be sent in a short period. These counters expire automatically within an hour. Like most websites, our servers may also
        record standard request logs.
      </p>

      <h2 id="cookies">Cookies and analytics</h2>
      <p>
        The website does not currently set cookies, and it does not load third-party analytics, advertising or tracking
        scripts. If that changes, this policy will be updated first and, where required, we will ask for your consent.
      </p>

      <h2 id="financial">Financial information</h2>
      <p>
        Days Rate never asks for or stores bank account numbers, card details or identity documents for people comparing rates.
        Payments and any identity checks happen with the provider you choose.
      </p>

      <h2 id="retention">How long we keep information</h2>
      <p>
        We keep information only for as long as we need it for the purposes above. Specific retention periods will be set out
        here before this policy takes effect.
      </p>

      <h2 id="rights">Your choices and rights</h2>
      <p>
        Depending on where you live, you may have the right to ask for a copy of the personal information we hold about you,
        to have it corrected or deleted, or to object to how it is used. To make a request, <Link href="/contact">contact us</Link>.
      </p>

      <h2 id="changes">Changes to this policy</h2>
      <p>If we change how we handle personal information, we will update this page before the change takes effect.</p>
    </ContentPage>
  );
}
