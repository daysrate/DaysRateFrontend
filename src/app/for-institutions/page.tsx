import type { Metadata } from "next";
import Link from "next/link";

import { PageHero } from "@/components/content/page-parts";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "For institutions",
  description: "How a licensed exchange provider is verified and listed on Days Rate, what it can do once listed, and how partnerships work.",
  alternates: { canonical: "/for-institutions" },
};

const STEPS = [
  ["Register", "Create an account and register your institution. This costs nothing and does not list you."],
  ["Submit documents", "Upload your licence and registration documents and credentials for review."],
  ["Verification", "A Days Rate compliance reviewer checks your documents against the issuing regulator. Verification is a compliance decision, never something you can buy."],
  ["Listed", "Once verified you appear in the directory and can publish rates, add branches and see your own analytics."],
];

export default function ForInstitutionsPage() {
  return (
    <>
      <PageHero title="For institutions">
        <p>Days Rate compares rates from licensed providers. Here is how a provider is verified and listed, and what is and is not available today.</p>
      </PageHero>
      <div className="mx-auto max-w-4xl space-y-10 px-4 py-10 sm:px-6">
        <section aria-labelledby="listing" className="space-y-4">
          <h2 id="listing" className="text-xl font-semibold text-navy">Getting listed</h2>
          <ol className="grid gap-3 sm:grid-cols-2">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="rounded-xl border border-border bg-white p-4">
                <p className="font-medium text-navy">{i + 1}. {title}</p>
                <p className="mt-1 text-sm text-cool-grey">{text}</p>
              </li>
            ))}
          </ol>
          <p className="text-sm text-cool-grey">Only verified institutions are shown to the public. Verification can be refused or paused, and it can take time while documents are checked.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/register" className={buttonVariants({ size: "lg" })}>Register your institution</Link>
            <Link href="/portal" className={buttonVariants({ variant: "outline", size: "lg" })}>Go to the institution portal</Link>
          </div>
        </section>

        <section aria-labelledby="rates" className="space-y-2">
          <h2 id="rates" className="text-xl font-semibold text-navy">Publishing rates</h2>
          <p className="text-cool-grey">Verified institutions submit rates by hand in the portal. Rates are checked before they are shown, flagged if they look wrong, and marked stale when they get old, so an out-of-date rate is never presented as current. Automatic feeds from a provider&apos;s own system are not available to institutions yet; they depend on a signed agreement and the provider&apos;s documentation.</p>
        </section>

        <section aria-labelledby="partners" className="space-y-2">
          <h2 id="partners" className="text-xl font-semibold text-navy">Partnerships</h2>
          <p className="text-cool-grey">Beyond a listing, a verified institution can apply to become a partner, for example to have referrals tracked. Applying is not approval. Each partner is taken through these stages, and each is checked against evidence: application, review, verification, approval, agreement, integration, testing, verification of the integration, and only then live. No partnership is active until a signed agreement and a passed test are recorded.</p>
          <p className="text-sm text-cool-grey">Apply from the Partner tab of your institution in the portal once you are registered.</p>
        </section>

        <section aria-labelledby="money" className="rounded-xl border border-gold-deep/30 bg-pale-gold p-5">
          <h2 id="money" className="font-semibold text-navy">What Days Rate does not do</h2>
          <p className="mt-1 text-sm text-ink">Days Rate never holds, moves or settles customers&apos; money. Customers complete any exchange with you directly, under your own licence and your own checks. Being listed is not an endorsement.</p>
        </section>

        <p className="text-sm text-cool-grey">Questions first? <Link href="/contact" className="text-brand-blue underline underline-offset-2">Contact us</Link> and choose &ldquo;Listing my institution&rdquo;.</p>
      </div>
    </>
  );
}
