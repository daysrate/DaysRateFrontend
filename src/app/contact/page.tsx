import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftRight, Building2 } from "lucide-react";

import { ContactForm } from "@/components/contact/contact-form";
import { PageHero } from "@/components/content/page-parts";

export const metadata: Metadata = {
  title: "Contact us",
  description: "Get in touch with Days Rate about the comparison service, listing your institution or a privacy request.",
};

export default function ContactPage() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;

  return (
    <>
      <PageHero title="Contact us">
        <p>Questions about Days Rate, listing your institution, or a rate that looks wrong? Send us a message.</p>
      </PageHero>

      <div className="container-page grid gap-8 py-8 lg:grid-cols-[1fr_20rem] lg:py-10">
        <ContactForm />

        <aside className="space-y-4">
          <div className="rounded-xl border border-gold-deep/30 bg-pale-gold p-5">
            <ArrowLeftRight className="size-5 text-gold-deep" aria-hidden="true" />
            <h2 className="mt-3 font-semibold text-navy">Asking about a transaction?</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-ink">
              Please contact the provider you exchanged with. Days Rate never handles money, so we can&apos;t see, change or
              cancel a transaction.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-white p-5">
            <Building2 className="size-5 text-brand-blue" aria-hidden="true" />
            <h2 className="mt-3 font-semibold text-navy">Financial institutions</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-cool-grey">
              Want to publish your rates on Days Rate? Choose &ldquo;Listing my institution&rdquo; and we&apos;ll explain the
              verification process.
            </p>
          </div>
          {email && (
            <p className="text-sm text-cool-grey">
              Or email us at{" "}
              <a href={`mailto:${email}`} className="font-medium text-brand-blue underline underline-offset-2">
                {email}
              </a>
              .
            </p>
          )}
          <p className="text-sm text-cool-grey">
            How we handle what you send: <Link href="/privacy-policy#contact" className="text-brand-blue underline underline-offset-2">Privacy Policy</Link>.
          </p>
        </aside>
      </div>
    </>
  );
}
