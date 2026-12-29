import type { Metadata } from "next";
import Link from "next/link";

import { PageHero } from "@/components/content/page-parts";
import { ContactForm } from "@/components/contact/contact-form";

export const metadata: Metadata = {
  title: "For businesses",
  description: "What Days Rate offers businesses today, what is not available yet, and how to enquire about business needs or data licensing.",
  alternates: { canonical: "/business" },
};

export default function BusinessPage() {
  return (
    <>
      <PageHero title="For businesses">
        <p>Days Rate is built for people comparing providers today. Here is exactly what a business can use now, and what is not available yet.</p>
      </PageHero>
      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_26rem]">
        <div className="space-y-8">
          <section aria-labelledby="now" className="space-y-2">
            <h2 id="now" className="text-xl font-semibold text-navy">Available now</h2>
            <ul className="list-disc space-y-1 pl-5 text-cool-grey">
              <li><Link href="/compare" className="text-brand-blue hover:underline">Rate comparison</Link> across verified providers, free for anyone, including businesses.</li>
              <li><Link href="/rates" className="text-brand-blue hover:underline">Market rates</Link> and <Link href="/market-insights" className="text-brand-blue hover:underline">market insights</Link>: past averages and provider differences, published only when enough providers contribute.</li>
            </ul>
          </section>
          <section aria-labelledby="not-yet" className="space-y-2">
            <h2 id="not-yet" className="text-xl font-semibold text-navy">Not available yet</h2>
            <ul className="list-disc space-y-1 pl-5 text-cool-grey">
              <li>Business accounts, bulk or recurring comparisons, and team features.</li>
              <li>Programmatic access (an API) for businesses.</li>
              <li>Licensed data products. See the <Link href="/data" className="text-brand-blue hover:underline">data licensing page</Link>: enquiries are welcome, but nothing is sold through the website yet and no rights are promised until they are agreed in writing.</li>
            </ul>
            <p className="text-sm text-cool-grey">An enquiry is not a commitment from either side. We will reply with what is actually possible.</p>
          </section>
          <section className="rounded-xl border border-gold-deep/30 bg-pale-gold p-5">
            <h2 className="font-semibold text-navy">Days Rate does not move money</h2>
            <p className="mt-1 text-sm text-ink">We compare providers. Any payment or exchange happens directly between you and the provider you choose, under their licence and checks.</p>
          </section>
        </div>
        <aside aria-labelledby="enquire">
          <h2 id="enquire" className="mb-3 text-xl font-semibold text-navy">Make an enquiry</h2>
          <ContactForm topics={["business", "data", "partnership"]} defaultTopic="business" />
        </aside>
      </div>
    </>
  );
}
