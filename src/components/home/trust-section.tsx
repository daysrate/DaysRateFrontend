import Link from "next/link";

const POINTS = [
  { title: "Verified providers", body: "Licences and documents reviewed by our compliance team before anything is published." },
  { title: "Every fee shown", body: "Fixed fee, percentage fee and the rate, side by side, for your exact amount." },
  { title: "Fresh or left out", body: "Every quote shows when it was published. Out-of-date rates are never shown as current." },
  { title: "Sponsored is labelled", body: "Paid placement is marked and never changes the ranking." },
];

export function TrustSection() {
  return (
    <>
      <section aria-labelledby="trust-heading" className="border-y border-line bg-white">
        <h2 id="trust-heading" className="sr-only">
          Transparent by design
        </h2>
        <dl className="container-page grid gap-x-10 gap-y-6 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {POINTS.map((p) => (
            <div key={p.title}>
              <dt className="text-sm font-semibold text-navy">{p.title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-cool-grey">{p.body}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section aria-labelledby="institutions-cta" className="container-page py-10">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-navy px-8 py-9 text-white">
          <div className="max-w-xl">
            <h2 id="institutions-cta" className="text-2xl font-semibold tracking-tight">
              Are you a licensed FX provider?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">
              Publish your rates to people comparing right now. Verification comes first, then your rates go live with the Verified badge.
            </p>
          </div>
          <Link href="/for-institutions" className="rounded-lg bg-white px-5 py-3 text-sm font-semibold text-navy hover:bg-pale-blue">
            List your institution
          </Link>
        </div>
      </section>
    </>
  );
}
