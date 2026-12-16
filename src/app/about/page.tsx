import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, Ban, Clock, Scale } from "lucide-react";

import { ContentPage } from "@/components/content/content-page";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "About Days Rate",
  description:
    "Days Rate is a foreign exchange comparison platform. We show what each provider pays out after fees, and we never handle your money.",
};

const PRINCIPLES = [
  {
    icon: Ban,
    title: "We never touch your money",
    body: "Days Rate does not accept, hold, transfer or settle customer funds. When you choose a provider, you complete the exchange with them.",
  },
  {
    icon: Scale,
    title: "Ranked by what arrives",
    body: "Results are ranked by the amount your recipient gets after fees, not by the headline rate.",
  },
  {
    icon: Clock,
    title: "Freshness is always visible",
    body: "Every quotation shows when it was last updated and when it expires. Out-of-date rates are left out rather than shown as current.",
  },
  {
    icon: BadgeCheck,
    title: "Verification you can check",
    body: "Only institutions whose credentials our compliance team has reviewed carry the Verified badge.",
  },
];

export default function AboutPage() {
  return (
    <ContentPage
      title="About Days Rate"
      intro="Days Rate helps people and businesses compare foreign exchange rates, fees and expected payouts before they choose where to exchange."
    >
      <h2 id="what-we-do">What we do</h2>
      <p>
        Exchanging money usually means comparing offers that are hard to compare: one provider advertises a strong rate but
        charges a fee, another charges nothing but builds a margin into the rate. Days Rate puts those offers side by side for
        your exact amount, works out what would actually arrive, and shows you every part of the calculation.
      </p>
      <p>
        Rates come from financial institutions and bureaux de change that publish them on Days Rate, and from approved reference
        feeds that supply indicative market rates. Each quotation is labelled with its source and with whether it is an
        indicative rate or an executable offer.
      </p>

      <h2 id="what-we-dont-do">What we don&apos;t do</h2>
      <p>
        Days Rate is a comparison and financial information platform. We are not a bank, a money transmitter or a bureau de
        change, and we do not give financial advice. When you choose a provider, you leave Days Rate and continue on that
        provider&apos;s own website or at their branch. The provider processes the payment, carries out any identity checks and
        is responsible for the transaction.
      </p>

      <h2 id="principles">Our principles</h2>
      <ul className="!list-none !pl-0 grid gap-4 sm:grid-cols-2">
        {PRINCIPLES.map(({ icon: Icon, title, body }) => (
          <li key={title} className="rounded-xl border border-border bg-white p-5">
            <Icon className="size-5 text-brand-blue" aria-hidden="true" />
            <h3 className="!mt-3">{title}</h3>
            <p className="mt-1.5 text-sm text-cool-grey">{body}</p>
          </li>
        ))}
      </ul>

      <h2 id="verification">How institutions are verified</h2>
      <p>
        Institutions apply to list on Days Rate and submit their registration details, regulatory licence and supporting
        documents. Our compliance team reviews them before the institution can publish rates. Rates that look unusual are
        flagged for review before they are shown. Verification can be suspended or withdrawn if an institution&apos;s status
        changes.
      </p>
      <p>
        Verification confirms what an institution has shown us. It is not an endorsement, and it does not mean Days Rate is
        responsible for the services the institution provides.
      </p>

      <div className="!mt-10 flex flex-wrap gap-3">
        <Link href="/compare" className={buttonVariants({ size: "lg" })}>
          Compare rates
        </Link>
        <Link href="/contact" className={buttonVariants({ size: "lg", variant: "outline" })}>
          Contact us
        </Link>
      </div>
    </ContentPage>
  );
}
