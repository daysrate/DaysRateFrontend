const POINTS = [
  {
    title: "Where rates come from",
    body: "Verified institutions publish their own rates and fees, and approved reference feeds supply indicative market rates. Every quotation shows its source and when it was last updated.",
  },
  {
    title: "How providers are verified",
    body: "Institutions submit their regulatory credentials and documents, which our compliance team reviews before anything is published. Only approved institutions carry the Verified badge.",
  },
  {
    title: "Why fees matter",
    body: "A fixed fee, a percentage fee and the margin built into the rate all reduce what arrives. We show each one so you can see the full cost.",
  },
  {
    title: "Why the best rate isn't always the best deal",
    body: "A provider with a higher headline rate can still pay out less once its fees are deducted. That is why results are ranked by net payout by default.",
  },
  {
    title: "How we rank",
    body: "Our comparison engine calculates the payout for your exact amount from each provider's published rate and fees, then ranks them. Out-of-date rates are left out rather than shown as current.",
  },
];

export function TrustSection() {
  return (
    <section aria-labelledby="trust-heading" className="bg-pale-blue/50">
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 id="trust-heading" className="text-2xl font-semibold text-navy sm:text-3xl">
          Transparent by design
        </h2>
        <dl className="mt-8 grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
          {POINTS.map((p) => (
            <div key={p.title}>
              <dt className="font-semibold text-navy">{p.title}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-cool-grey">{p.body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
