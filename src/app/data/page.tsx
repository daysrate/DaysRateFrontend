import type { Metadata } from "next";
import Link from "next/link";

import { Notice, PageHero } from "@/components/content/page-parts";
import { ContactForm } from "@/components/contact/contact-form";
import { getDataCatalogue } from "@/lib/api/endpoints";

export const metadata: Metadata = {
  title: "Data licensing",
  description: "Market data products Days Rate offers under a licence, what is listed today, and how to enquire.",
  alternates: { canonical: "/data" },
};

export const revalidate = 300;

export default async function DataPage() {
  const products = await getDataCatalogue().catch(() => null);
  return (
    <>
      <PageHero title="Data licensing">
        <p>Figures worked out from rates collected by Days Rate, for organisations that need them in their own systems. This page is a catalogue and an enquiry form. Nothing can be bought or accessed from here.</p>
      </PageHero>
      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_26rem]">
        <div className="space-y-8">
          <section aria-labelledby="catalogue" className="space-y-3">
            <h2 id="catalogue" className="text-xl font-semibold text-navy">What is listed</h2>
            {!products ? (
              <Notice failed title="The catalogue is temporarily unavailable">Please try again in a moment.</Notice>
            ) : products.length === 0 ? (
              <Notice title="No data products are available for licensing yet">
                A product is listed only after its legal review is recorded. None has reached that point. You can still enquire, and we will say plainly what is and is not possible.
              </Notice>
            ) : (
              <ul className="grid gap-3">
                {products.map((p) => (
                  <li key={p.code} className="rounded-xl border border-border bg-white p-4">
                    <p className="font-medium text-navy">{p.name}</p>
                    <p className="text-sm text-brand-blue">{p.kind}</p>
                    {p.description && <p className="mt-1 text-sm text-cool-grey">{p.description}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="terms" className="space-y-2">
            <h2 id="terms" className="text-xl font-semibold text-navy">How access works</h2>
            <ul className="list-disc space-y-1 pl-5 text-cool-grey">
              <li>A listing is not a licence. Access needs a written agreement, or a plan that includes the product, and is limited to what that agreement says: products, currency pairs, countries, history, and monthly use.</li>
              <li>Figures are averages and ranges across providers on Days Rate. Providers are not named, and a figure is published only when enough providers contribute.</li>
              <li>Data describes providers on Days Rate, not the whole market. It is not financial advice and is not a live or tradable rate.</li>
              <li>Prices are not published. They are set in the agreement.</li>
            </ul>
            <p className="text-sm text-cool-grey">Already have access? Sign in and open the <Link href="/portal" className="text-brand-blue underline">Data tab of your institution</Link>.</p>
          </section>
        </div>
        <aside aria-labelledby="enquire">
          <h2 id="enquire" className="mb-3 text-xl font-semibold text-navy">Enquire about data</h2>
          <ContactForm topics={["data"]} defaultTopic="data" />
        </aside>
      </div>
    </>
  );
}
